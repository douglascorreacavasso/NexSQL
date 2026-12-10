// Qualidade documental da evidência: não é probabilidade, nem prova causal.
'use strict';
(function(G){
 const states=['não conferida','mesma fotografia e completa','parcial','outra fotografia'];
 const deps=t=>[...new Set([...(t.depends||[]),...(t.parent?[t.parent]:[])])];
 const validCount=n=>Number.isSafeInteger(n)&&n>=0;
 function assess(plan,ev,review,agenda,tree,observado){
  const tests=plan.testes||[],rows=new Map(),by=new Map(tests.map(t=>[t.id,t])),groups=new Map();
  for(const e of ev){if(!groups.has(e.id))groups.set(e.id,[]);groups.get(e.id).push(e);}
  const blocking=new Set();
  for(const t of tests){const entries=groups.get(t.id)||[],e=entries[0];let state='pendente',reason='Obter resultado da consulta.';
   if(e){const q=e.qualidade||{};
    if(entries.length!==1){state='contraditória';reason='Mais de uma evidência ativa para o teste.';}
    else if(e.status==='erro'){state='inconclusiva';reason='Erro de execução não é evidência negativa.';}
    else if(!['indício','sem indício','recebido'].includes(e.status)||!validCount(e.linhas)||(e.status==='sem indício'&&e.linhas!==0)||(e.status==='indício'&&e.linhas===0)){state='contraditória';reason='Estado ou contagem incompatível.';}
    else if(q.estado==='outra fotografia'||(q.observado&&q.observado!==observado)){state='desatualizada';reason='A evidência pertence a outra fotografia; repetir no contexto atual.';}
    else if(q.estado==='parcial'){state='incompleta';reason='Exportação parcial ou limitada; obter resultado integral.';}
    else if(q.estado==='mesma fotografia e completa'&&q.observado===observado){state='conferida';reason='Analista declarou mesma fotografia e exportação completa; não comprova causalidade.';}
    else {state='não conferida';reason='Origem, parâmetros ou completude não confirmados pelo analista.';}
   }
   if(['contraditória','desatualizada','incompleta'].includes(state))blocking.add(t.id);
   rows.set(t.id,{id:t.id,titulo:t.titulo,state,reason});
  }
  // Dependências inválidas contaminam a aplicabilidade, inclusive em evidências já recebidas.
  let changed=true;while(changed){changed=false;for(const t of tests){if(blocking.has(t.id))continue;const r=rows.get(t.id);if(r.state==='pendente')continue;const bad=deps(t).find(id=>!by.has(id)||blocking.has(id)||['pendente','inconclusiva'].includes(rows.get(id)?.state));if(bad){blocking.add(t.id);r.state='dependência inválida';r.reason='Rever evidência dependente de '+bad+'.';changed=true;}}}
  // A autocrítica possui verificações de consistência entre grupos e excedentes.
  const global=!!review?.blocked;
  const rank={'contraditória':0,'desatualizada':1,'incompleta':2,'dependência inválida':3,'inconclusiva':4,'pendente':5,'não conferida':6,'conferida':7};
  const order=[...rows.values()].sort((a,b)=>rank[a.state]-rank[b.state]||a.id.localeCompare(b.id));
  const branches=(tree?.branches||[]).map(h=>{const rs=h.ids.map(id=>rows.get(id)).filter(Boolean);const counts={};for(const r of rs)counts[r.state]=(counts[r.state]||0)+1;const invalid=rs.some(r=>blocking.has(r.id));return {id:h.id,title:h.title,counts,state:global?'revisar consistência global':h.missing.length||invalid?'revisar evidências':rs.length&&rs.every(r=>r.state==='conferida')?'documentação conferida':rs.some(r=>r.state==='pendente'||r.state==='inconclusiva')?'investigação em aberto':'documentação não conferida'};});
  const usable=(agenda?.rows||[]).filter(r=>r.estado!=='bloqueado');const ready=new Set(usable.map(r=>r.id));
  const repair=order.find(r=>blocking.has(r.id)&&ready.has(r.id)&&r.state!=='dependência inválida');
  const unresolved=order.find(r=>r.state==='não conferida'&&ready.has(r.id));
  const next=repair?{id:repair.id,text:'Reobter evidência: '+repair.reason}:global?{id:null,text:'Rever inconsistências na autocrítica antes de concluir.'}:agenda?.next?{id:agenda.next.id,text:'Prosseguir com a agenda: '+agenda.next.motivo}:unresolved?{id:unresolved.id,text:'Confirmar origem e completude ou repetir o teste.'}:null;
  return {version:1,rows:order,branches,blocked:global||blocking.size>0,global,unconfirmed:order.filter(r=>r.state==='não conferida').length,next};
 }
 function metadata(state,observado){if(!states.includes(state))throw Error('Qualidade de evidência inválida.');return {estado:state,observado:state==='mesma fotografia e completa'?observado:null};}
 G.SQLQualidade={assess,metadata,states};
})(typeof window!=='undefined'?window:globalThis);
