const assert=require('node:assert/strict'),G=require('./carregar');const r=G.SQLAuditoria033.run();assert.equal(r.checks.length,44);assert.equal(r.totais.falhou,0,JSON.stringify(r.checks.filter(x=>x.state==='falhou')));
for(const w of ['\u2000','\u2003','\u2028','\u2029','\u202f','\u3000','\ufeff']){const t=G.SQLLex.significativos(G.SQLLex.tokenizar('SELECT'+w+'1'));assert.equal(t.length,2);assert.equal(t[1].v,'1');}
console.log('44 critérios de tradução e 7 variantes de espaço Unicode aprovados.');
