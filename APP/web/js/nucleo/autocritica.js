// Contraprovas de cobertura: não confundem coincidência com causalidade.
'use strict';
(function(G){
 const good=e=>e&&['indício','sem indício'].includes(e.status)&&Number.isSafeInteger(e.linhas)&&e.linhas>=0;
 function expand(p,ev){
  const m=new Map(ev.map(e=>[e.id,e])),base=p.testes.find(t=>t.id==='final');if(!base)return;
  for(const cross of p.testes.slice().filter(t=>t.id.startsWith('cruza_'))){
   const source=p.testes.find(t=>t.id===cross.parent&&t.comparavel);if(!source||!good(m.get(cross.id))||!good(m.get('final'))||!good(m.get(source.id)))continue;
   const id='contra_'+source.id;if(p.testes.some(t=>t.id===id))continue;
   p.testes.push({id,titulo:'Contraprova de cobertura: '+source.titulo,kind:'duplicados',parent:cross.id,depends:['final',source.id,cross.id],exp:'Chaves duplicadas no resultado sem multiplicidade correspondente nesta fonte isolada. Inclui chave NULL sem par. Resultado positivo limita a hipótese de causa única; não prova outra causa.',sql:G.SQLFormatador.formatar(`SELECT R.CHAVE AS CHAVE, R.QUANTIDADE AS QUANTIDADE FROM (${base.sql}) R LEFT JOIN (${source.sql}) S ON R.CHAVE = S.CHAVE WHERE S.CHAVE IS NULL`,{estilo:'alinhado'})});
  }
 }
 function review(p,ev,s){
  const m=new Map(ev.map(e=>[e.id,e])),issues=[],hypotheses=[];const add=(code,level,msg)=>issues.push({code,level,msg});
  const f=m.get('final'),hasFinal=p.testes.some(t=>t.id==='final');
  if(hasFinal&&good(f)&&s&&Number.isSafeInteger(s.grupos)){
   const key=s.perfis?.find(x=>x.nome===s.chave);
   if(!key||key.nulos||key.vazios)add('chave','atencao','Chave nula, vazia ou não perfilada: confira agrupamento e convenção de exportação.');
   else if(f.linhas!==s.grupos||(Number.isSafeInteger(f.excedentes)&&f.excedentes!==s.extras))add('fotografia','bloqueio','A recontagem não coincide com a fotografia em grupos ou excedentes. Revise filtros, instante, chave e collation.');
  }
  if(hasFinal&&good(f)&&!Number.isSafeInteger(f.excedentes))add('legado','bloqueio','Reimporte a recontagem de referência para obter as novas métricas de excedentes.');
  for(const t of p.testes.filter(t=>t.comparavel)){
   const source=m.get(t.id),c=m.get('cruza_'+t.id),n=m.get('contra_'+t.id);let estado='pendente',msg='Aguarda evidências de referência e fonte.';
   if(good(f)&&good(source)){
    if(f.linhas===0){estado='sem população';msg='Não há grupos duplicados na recontagem.';}
    else if(source.linhas===0){estado='sem apoio';msg='Fonte isolada sem multiplicidade nesta execução; outras causas ainda possíveis.';}
    else if(good(c)){
     if(!Number.isSafeInteger(c.excedentes))add('legado_'+t.id,'bloqueio','Reimporte o cruzamento para obter os excedentes: '+t.titulo);
     if(c.linhas>Math.min(f.linhas,source.linhas))add('cruza_'+t.id,'bloqueio','Cruzamento excede grupos de referência ou da fonte: '+t.titulo);
     if(!good(n)){estado='aguarda contraprova';msg='Verifique os grupos que não possuem multiplicidade correspondente.';}
     else{
      if(c.linhas+n.linhas!==f.linhas||[c,n,f].every(e=>Number.isSafeInteger(e.excedentes))&&c.excedentes+n.excedentes!==f.excedentes)add('particao_'+t.id,'bloqueio','Cruzamento e contraprova não recompõem a referência: '+t.titulo);
      estado=n.linhas>0?'cobertura parcial ou ausente':'cobertura observada';msg=`${c.linhas} grupo(s) com coincidência; ${n.linhas} sem coincidência. ${n.linhas?'A multiplicidade desta fonte não cobre todos os grupos.':'Cobertura não comprova causalidade nem exclusividade.'}`;
     }
    }else{estado='aguarda cruzamento';msg='Multiplicidade isolada não prova impacto no resultado.';}
   }
   hypotheses.push({id:t.id,titulo:t.titulo,estado,msg});
  }
  if(!p.testes.some(t=>t.id.startsWith('contra_')))add('alternativas','atencao','Sem contraprova automática aplicável/concluída: documente alternativas, filtros e limites; inclua teste manual quando necessário.');
  return {issues,hypotheses,blocked:issues.some(x=>x.level==='bloqueio')};
 }
 G.SQLAutocritica={expand,review};
})(typeof window!=='undefined'?window:globalThis);
