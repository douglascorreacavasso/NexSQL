// Orquestra motores locais. Cada conclusão mantém origem e natureza; nenhum SQL é executado.
'use strict';
(function(G){
 const limit='Coordenação por regras, não consenso independente: motores compartilham parser e dados. Alertas sintáticos e históricos não comprovam causalidade. Revise custos e execute somente leitura autorizada.';
 function inspect(sql,objetivo,context={}){
  const findings=[],engines=[],proposals=[],notes=[];
  function run(name,fn){try{const x=fn();engines.push({name,state:'consultado'});return x;}catch(e){engines.push({name,state:'indisponível',reason:String(e.message).slice(0,300)});return null;}}
  const add=(engine,type,msg,tool=null)=>findings.push({engine,type,msg,tool});
  const intent=run('Intenção',()=>G.SQLIntencao.interpretar(objetivo));
  if(intent?.candidatos.length)add('Intenção','interpretação',intent.explicacao+' '+intent.candidatos.map(x=>x.modo).join(', '));
  const prev=run('Prevenção',()=>G.SQLPreventivo.analyze(sql,{edges:context.edges||[],data:context.data||null}));
  if(!prev?.eligible||intent?.status==='revisao')return {engines,findings,proposals,notes:['Consulta fora do escopo de leitura ou objetivo requer revisão. Nenhum diagnóstico SQL adicional proposto.'],limit};
  for(const f of prev.risks)add('Prevenção',f.code.startsWith('historico_')?'histórico':'risco estático',f.where+': '+f.msg+' '+f.action,f.code==='extremo_empate'?'complexos':f.code==='between'?'temporal':f.code.startsWith('historico_')?'cardinalidade':null);
  const lineage=run('Linhagem',()=>G.SQLLinhagem.analisar(G.SQLEstrutura.analisar(sql)));
  if(lineage)add('Linhagem','estrutura',`${lineage.escopos.length} escopo(s), ${lineage.relacoes.length} relação(ões) observada(s). Não são FKs comprovadas.`,'linhagem');
  const business=run('Negócio',()=>G.SQLNegocio.analisar(sql,context.rules||[]));
  for(const x of business?.observacoes||[])add('Negócio',x.estado==='divergente'?'divergência de contrato':'classificação observada',`${x.saida}: ${x.tabela}.${x.coluna}; NULL → ${x.nulo}; não NULL → ${x.nao_nulo}. ${x.alerta}`,'negocio');
  const filters=run('Filtros',()=>G.SQLFiltros.analyze(sql));
  if(filters?.groups.length)add('Filtros','estrutura',`${filters.groups.length} grupo(s) cumulativo(s). ${filters.reason}`,'causa_raiz');
  const complex=run('SQL complexo',()=>G.SQLComplexos.analyze(sql));
  if(complex){add('SQL complexo','estrutura',`${complex.scopes.length} escopo(s) e ${complex.tests.length} teste(s) de contagem disponíveis. Dependências externas preservadas.`,'complexos');
   for(const t of complex.tests)proposals.push({id:'coop_'+t.id,kind:'coop_contagem',titulo:'Cooperação — '+t.label,sql:t.sql,exp:complex.limite,scope:t.scope,label:t.label});
  }
  if(prev.risks.some(x=>x.code==='extremo_empate')&&complex?.tests.some(x=>x.label.includes('MAX correlacionado')))add('Prevenção + SQL complexo','encaminhamento','Risco de empate no extremo convertido em teste de contagem de grupos candidatos. Ainda não demonstra impacto final.','complexos');
  if(business?.observacoes.length&&lineage?.relacoes.some(x=>x.juncao==='LEFT'))add('Negócio + Linhagem','encaminhamento','Classificação e LEFT JOIN coexistem. Verifique a origem do NULL e a ausência de correspondência antes de atribuir significado funcional.','negocio');
  if(prev.risks.some(x=>x.code==='between')&&filters?.groups.length)add('Prevenção + Filtros','encaminhamento','Há limite temporal em uma consulta com filtros. Investigue as etapas cumulativas e confirme tipo e convenção temporal.','causa_raiz');
  return {engines,findings,proposals,notes,limit};
 }
 function available(staticReport,plan){const ids=new Set(plan.testes.map(t=>t.id)),sqls=new Set(plan.testes.map(t=>t.sql.trim()));return staticReport.proposals.filter(t=>{if(ids.has(t.id)||sqls.has(t.sql.trim()))return false;ids.add(t.id);sqls.add(t.sql.trim());return true;});}
 function countEvidence(txt){const n=G.SQLComplexos.evidence(txt);return {status:'recebido',linhas:1,quantidade:n,colunas:['N']};}
 function coordinate(report,plan,ev,agenda,quality,review,tree){
  const by=new Map(ev.map(e=>[e.id,e])),q=new Map(quality.rows.map(r=>[r.id,r.state]));
  const results=plan.testes.filter(t=>t.kind==='coop_contagem').map(t=>({id:t.id,titulo:t.titulo,scope:t.scope,quantidade:by.get(t.id)?.quantidade??null,quality:q.get(t.id)||'pendente'}));
  const conflicts=[];const row=t=>results.find(r=>r.id===t.id);const tests=plan.testes.filter(t=>t.kind==='coop_contagem'&&report.proposals.some(p=>p.id===t.id&&p.sql===t.sql&&p.scope===t.scope&&p.label===t.label));
  for(const scope of new Set(tests.map(t=>t.scope))){const scoped=tests.filter(t=>t.scope===scope),before=scoped.find(t=>t.label==='População de entrada (antes do WHERE interno)'),after=scoped.find(t=>t.label==='População selecionada (WHERE interno intacto)'),dupes=scoped.find(t=>t.label==='Grupos de candidatos repetidos após MAX correlacionado');
   // Only compare exact generated diagnostic semantics within one scope, never arbitrary counts.
   const comparable=(a,b)=>a&&b&&row(a)?.quality==='conferida'&&row(b)?.quality==='conferida'&&Number.isSafeInteger(row(a).quantidade)&&Number.isSafeInteger(row(b).quantidade);
   if(comparable(before,after)&&row(after).quantidade>row(before).quantidade)conflicts.push({ids:[before.id,after.id],msg:'Contagem após WHERE superior à população anterior no mesmo escopo declarado. Revise fotografia, parâmetros e exportação.'});
   if(comparable(after,dupes)&&row(dupes).quantidade>Math.floor(row(after).quantidade/2))conflicts.push({ids:[after.id,dupes.id],msg:'Grupos repetidos exigem ao menos duas linhas por grupo. Contagens incompatíveis no mesmo escopo declarado.'});
  }
  const repair=quality.rows.find(r=>['contraditória','desatualizada','incompleta'].includes(r.state)&&agenda.rows.some(a=>a.id===r.id&&a.estado!=='bloqueado'));
  // A pending dependent test may be listed as ready by the legacy agenda even with a partial parent.
  const map=new Map(plan.testes.map(t=>[t.id,t]));
  function goodParents(id,seen=new Set()){if(seen.has(id)||seen.size>=128)return false;const t=map.get(id);if(!t)return false;const next=new Set(seen).add(id);return [...new Set([...(t.depends||[]),...(t.parent?[t.parent]:[])])].every(k=>['conferida','não conferida'].includes(q.get(k))&&goodParents(k,next));}
  const ready=agenda.rows.find(a=>a.estado==='pronto'&&goodParents(a.id));
  const pending=available(report,plan);let next;
  if(repair)next={type:'test',id:repair.id,text:'Revisar evidência: '+repair.reason};
  else if(conflicts.length)next={type:'test',id:conflicts[0].ids[0],text:conflicts[0].msg};
  else if(review.blocked)next={type:'review',text:'Rever autocrítica e dependências comprometidas antes de continuar por esses ramos.'};
  else if(ready)next={type:'test',id:ready.id,text:ready.motivo};
  else if(quality.blocked)next={type:'review',text:'Rever dependências comprometidas antes de continuar por esses ramos.'};
  else if(agenda.next?.estado==='erro')next={type:'test',id:agenda.next.id,text:agenda.next.motivo};
  else if(pending.length)next={type:'propose',text:'Há diagnósticos complementares de SQL complexo ainda não incorporados. Revise os candidatos.'};
  else if(quality.unconfirmed)next={type:'review',text:'Confirme origem e completude das evidências ou repita os testes.'};
  else next={type:'review',text:'Revise hipóteses alternativas, escopo e conclusão. Ausência de conflito não comprova causa.'};
  return {next,results,conflicts,pending,blocked:quality.blocked||review.blocked||conflicts.length>0,branches:tree.branches.length,shared:tree.shared.length,limit};
 }
 G.SQLCooperacao={inspect,available,countEvidence,coordinate};
})(typeof window!=='undefined'?window:globalThis);
