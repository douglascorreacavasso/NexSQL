const assert=require('node:assert/strict'),G=require('./carregar'),C=G.SQLCooperacao;
const real=require('fs').readFileSync(__dirname+'/t_filtros.js','utf8').match(/const real="([^"\n]+)";/)[1];
const r=C.inspect(real,'Por que existem pessoas repetidas?');
assert.equal(r.engines.filter(x=>x.state==='consultado').length,6);assert.equal(r.proposals.length,4);assert.equal(r.findings.filter(x=>x.type==='encaminhamento').length,3);assert(r.proposals.every(t=>!t.sql.includes('DELETE')));
const p={testes:[...r.proposals],relacoes:[]};assert.equal(C.available(r,p).length,0);assert.equal(C.available(r,{testes:[{id:'other',sql:r.proposals[0].sql}]}).length,3);
assert.equal(C.inspect(real,'Quero excluir registros').proposals.length,0);assert.equal(C.inspect('DELETE FROM P','duplicidades').proposals.length,0);
assert.equal(C.countEvidence('N\n0').quantidade,0);assert.equal(C.countEvidence('N\n100').linhas,1);for(const x of ['-1','N\n1\n2','1.2','9007199254740992'])assert.throws(()=>C.countEvidence(x));
const day='2026-11-23';const ev=(id,n,state='mesma fotografia e completa')=>({id,...C.countEvidence('N\n'+n),qualidade:G.SQLQualidade.metadata(state,day)});
function calc(plan,entries){const a=G.SQLPlanejador.agenda(plan,entries,{}),v=G.SQLAutocritica.review(plan,entries,null),h=G.SQLHipoteses.build(plan,a,v),q=G.SQLQualidade.assess(plan,entries,v,a,h,day);return C.coordinate(r,plan,entries,a,q,v,h);}
let n=0;for(let before=0;before<8;before++)for(let after=0;after<8;after++)for(let groups=0;groups<8;groups++){
 const entries=[ev('coop_T2',before),ev('coop_T3',after),ev('coop_T4',groups)];const x=calc(p,entries);assert.equal(x.conflicts.length,Number(after>before)+Number(groups>Math.floor(after/2)));assert.equal(x.blocked,x.conflicts.length>0);if(x.conflicts.length)assert.equal(x.next.type,'test');n++;
}
let x=calc(p,[ev('coop_T2',1,'parcial'),ev('coop_T3',4),ev('coop_T4',3)]);assert.equal(x.next.id,'coop_T2');assert.equal(x.conflicts.length,1);assert(x.blocked);
x=calc(p,[ev('coop_T2',1,'não conferida'),ev('coop_T3',4,'não conferida')]);assert.equal(x.conflicts.length,0);
const child={id:'dependent',kind:'manual',titulo:'Dependente',sql:'SELECT 1',depends:['coop_T2']};x=calc({testes:[...p.testes,child]},[ev('coop_T2',2,'parcial')]);assert.equal(x.next.id,'coop_T2');
const altered={testes:p.testes.map(t=>t.id==='coop_T2'?{...t,sql:'SELECT 0 AS N'}:t)};assert.equal(calc(altered,[ev('coop_T2',0),ev('coop_T3',1)]).conflicts.length,0);
const rule={tabela:'M4CBR_CJF_ENVFOLHA',coluna:'CBR_STATUS',saida:'STATUS_ENVIO',nulo:'X',nao_nulo:'Y',ativo:true};assert(C.inspect(real,'duplicidades',{rules:[rule]}).findings.some(f=>f.type==='divergência de contrato'));
(async()=>{assert.equal((await G.SQLInvestigacao.evidencia('N\n0',p.testes[0])).quantidade,0);console.log('023: '+n+' combinações de contagens, encaminhamentos cruzados, recusa de alterações, deduplicação, contrato, qualidade e integração de evidência OK.');})().catch(e=>{console.error(e);process.exitCode=1});
