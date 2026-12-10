const assert=require('assert/strict'), I=require('./carregar').SQLInvestigacao;
const a=s=>JSON.parse(JSON.stringify(I.analisar(s,'id').relacoes));
assert.deepEqual(a('SELECT a.id FROM dbo.a a LEFT JOIN dbo.b b ON a.id=b.id AND b.x=a.y')[0].pares,[['id','id'],['y','x']]);
for(const s of ['SELECT a.id FROM a JOIN b ON a.id=b.id OR a.x=b.x','SELECT a.id FROM a JOIN b ON a.id=b.id AND b.flag=1','SELECT a.id FROM a JOIN a b ON a.id=b.id','SELECT a.id FROM a JOIN b ON a.id=b.id JOIN a c ON c.id=b.id AND c.x=a.x'])assert.equal(a(s).length,s.includes('JOIN a c')?1:0,s);
console.log('Extração relacional conservadora: OK');

(async()=>{assert.equal((await I.evidencia('QUANTIDADE\n0',{kind:'grafo_contagem'})).quantidade,0);assert.equal((await I.evidencia('id\tQUANTIDADE\n1\t2\n2\t3',{kind:'grafo_duplicados'})).quantidade,5);await assert.rejects(()=>I.evidencia('QUANTIDADE\n',{kind:'grafo_contagem'}));console.log('Evidências quantitativas do grafo: OK');})().catch(e=>{console.error(e);process.exitCode=1;});
