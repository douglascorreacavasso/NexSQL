'use strict';
// Regressão estrutural com tabelas/identificadores sintéticos; nenhum dado de produção.
const assert=require('assert/strict'), C=require('./carregar.js');
const F=C.SQLFormatador,L=C.SQLLex;
const fragment="A.unidade, B.id, B.nome, C.status, case when C.status is null then 'NÃO ENVIADO' else 'ENVIADO' end STATUS_ENVIO FROM historico A inner join pessoa B on A.id= B.id left join( select X.* from envio X where X.ordem=( select max( Y.ordem) from envio Y where Y.id= X.id and Y.data between {d '2026-01-01'} and {d '2026-11-23'})) C on C.id= A.id where 1= 1 and( {d '2026-01-01'} is null or {d '2026-11-23'} is null or C.id is null or C.data between {d '2026-01-01'} and {d '2026-11-23'}) and( NULL is null or B.id= NULL) and( '110' is null or A.unidade= '110') order by A.unidade, B.nome";
const sql='SELECT '+fragment;
const opt={estilo:'alinhado'};
const canonical=s=>JSON.stringify(L.tokenizar(s).filter(t=>t.tipo!=='ws').map(t=>t.tipo==='odbc'?['odbc',t.marcador.toUpperCase(),t.literal]:[t.tipo,['chave','tipo'].includes(t.tipo)||F.FUNCOES.has(t.up)&&t.tipo==='nome'?t.up:t.v]));
const r=F.formatar(sql,opt);
assert.equal(canonical(r),canonical(sql));assert.equal(F.formatar(r,opt),r);
assert.ok(r.startsWith('  SELECT A.unidade\n       , B.id\n       , B.nome'));
assert.ok(r.includes('\n   INNER JOIN pessoa B\n      ON A.id= B.id'));
assert.ok(r.includes("CASE WHEN C.status IS NULL THEN 'NÃO ENVIADO' ELSE 'ENVIADO' END STATUS_ENVIO"));
assert.ok(r.includes("BETWEEN {D '2026-01-01'} AND {D '2026-11-23'}"));
assert.ok(r.includes('\n                  SELECT MAX(Y.ordem)'));
assert.ok(r.includes('\n              OR B.id= NULL'));
assert.equal(F.prepararSelect(fragment).sql,sql);assert.equal(F.prepararSelect(sql).completado,false);
assert.equal(F.prepararSelect('A.id = 1').completado,false);
const findings=C.SQLRegras.verificar(sql,{dialeto:'sqlserver'}).achados.map(x=>x.regra);
for(const id of ['agregada_no_where','apelido_desconhecido','ambigua'])assert.ok(!findings.includes(id),id);
assert.ok(findings.includes('igual_null'));
assert.ok(C.SQLRegras.verificar('SELECT a.id FROM t a WHERE MAX(a.id)>1',{dialeto:'sqlserver'}).achados.some(x=>x.regra==='agregada_no_where'));
assert.ok(C.SQLRegras.verificar('SELECT z.id FROM t a',{dialeto:'sqlserver'}).achados.some(x=>x.regra==='apelido_desconhecido'));
for(const query of ["SELECT a, 'AND OR -- {d ''2020-01-01''}' FROM t WHERE a BETWEEN 1 AND 3 AND (b=2 OR b=3)","SELECT CASE WHEN a=1 THEN CASE WHEN b=2 THEN 3 ELSE 4 END ELSE 5 END AS x FROM t",'SELECT COUNT(*), MAX(a), a FROM t GROUP BY a','SELECT a FROM t UNION ALL SELECT b FROM u','SELECT a, (SELECT MAX(b) FROM u WHERE u.id=t.id) AS x FROM t',"SELECT {ts '2026-01-01 08:09:10'}, {t '08:09:10'}",'SELECT [x], `y`, "z" FROM t WHERE a = - - 1',"SELECT 1 -- comentario\nFROM t",'SELECT 1; SELECT 2;']){
 const result=F.formatar(query,opt);assert.equal(canonical(result),canonical(query),query);assert.equal(F.formatar(result,opt),result,query);
}
console.log('Caso corporativo: regressão, escopos, ODBC, preservação de tokens e idempotência OK.');

(async()=>{
 const frequencies=[1,1,3,2,1,1,2,3,2,2,3,2];
 const rows=frequencies.flatMap((n,i)=>Array.from({length:n},()=>['110',String(i+1),'Pessoa '+(i+1),i===1||i===4?'NULL':'0',i===1||i===4?'NÃO ENVIADO':'ENVIADO']));
 const tab=C.SQLTabela.Tabela.deMatriz(['SCO_ID_WORK_UNIT','STD_ID_PERSON','SCO_GB_NAME','CBR_STATUS','STATUS_ENVIO'],rows);
 assert.equal(tab.n,23);assert.equal(C.SQLInvestigar.chaveCandidata(tab),1);
 const exact=await C.SQLInvestigar.duplicadosExatos(tab);const key=await C.SQLInvestigar.duplicadosPorChave(tab,[1]);
 assert.equal(exact.grupos,8);assert.equal(exact.linhasExtras,11);assert.equal(key.identicos,8);assert.equal(key.maiorGrupo,3);
 console.log('Resultado anonimizado: 23 linhas, 12 pessoas, 8 grupos repetidos, 11 linhas excedentes — OK.');
})().catch(e=>{console.error(e);process.exitCode=1;});
