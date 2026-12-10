'use strict';
const assert=require('assert/strict'),C=require('./carregar');
(async()=>{const r=await C.SQLAuditoria.run();assert.equal(r.checks.length,25);assert.equal(r.totais.falhou,0,JSON.stringify(r.checks.filter(x=>x.state==='falhou')));assert.equal(r.totais.indisponivel,0);console.log('Auditoria 014: 25 critérios de referência e regressão do JOIN sem evidência: OK.');})().catch(e=>{console.error(e);process.exitCode=1;});
