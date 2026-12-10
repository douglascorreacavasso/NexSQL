'use strict';
const assert=require('assert/strict'),C=require('./carregar'),I=C.SQLInvestigacao;
(async()=>{
 const a='id\tunit\tstatus\n1\t110\t0\n1\t110\t0\n2\t110\tNULL\n3\t110\t0\n4\t120\t0\nNULL\t110\t0';
 const b='status\tunit\tid\n0\t120\t4\n0\t110\t1\n1\t110\t2\n0\t110\t5\n0\t110\tNULL';
 const d=await I.comparar(a,b,'id,unit');assert.equal(d.adicionadas,1);assert.equal(d.removidas,1);assert.equal(d.comuns,3);assert.equal(d.alteradas,2);assert.equal(d.iguais,1);assert.equal(d.multiplicidadeAlterada,1);assert.equal(d.linhasAdicionadas,2);assert.equal(d.linhasRemovidas,3);assert.equal(d.chavesInvalidasAntes,1);assert.equal(d.chavesInvalidasAgora,1);
 const diff=await I.comparar(a,'id\tunit\n1\t110','id,unit');assert.equal(diff.alteradas,null);assert.equal(diff.removidas,3);assert.equal(diff.multiplicidadeAlterada,1);
 const empty=await I.comparar('id\tv\n1\tx','id\tv','id');assert.equal(empty.removidas,1);assert.equal(empty.linhasRemovidas,1);
 const zero=await I.comparar('id\tv\n01\tx','id\tv\n1\tx','id');assert.equal(zero.removidas,1);assert.equal(zero.adicionadas,1);
 await assert.rejects(()=>I.comparar('id\tv\n1\tx','id\tx\n1\ty','v'));await assert.rejects(()=>I.comparar('id\tid\n1\t2','id\tid\n1\t2','id'));await assert.rejects(()=>I.comparar(a,b,'id,id'));
 const p={testes:[{id:'final'},{id:'fonte0'},{id:'cruza_fonte0',parent:'fonte0',depends:['final','fonte0']},{id:'manual1'}]};const ev=p.testes.map(t=>({id:t.id,status:'indício'}));const e=I.atualizarEvidencia(p,ev,'final',{status:'sem indício'});assert.equal(p.testes.length,3);assert.ok(!e.some(x=>x.id==='cruza_fonte0'));assert.ok(e.some(x=>x.id==='manual1'));assert.equal(e.find(x=>x.id==='final').status,'sem indício');
 // A deterministic batch of reordered snapshots must remain equal.
 for(let k=0;k<100;k++){const rows=Array.from({length:30},(_,i)=>`${i%7}\t${(i+k)%4}`);const d=await I.comparar('id\tv\n'+rows.join('\n'),'id\tv\n'+rows.slice().reverse().join('\n'),'id');assert.equal(d.alteradas,0);assert.equal(d.iguais,7);}
 console.log('Fotografias: 100 permutações, chaves compostas, multiplicidade, alteração, ausências, estrutura, nulos e invalidação: OK');
})().catch(e=>{console.error(e);process.exitCode=1});
