// Ramos independentes sobre o mesmo plano: uma única evidência por ID, nunca por semelhança de texto.
'use strict';
(function(G){
 const dep=t=>[...new Set([...(t.depends||[]),...(t.parent?[t.parent]:[])])];
 const uniq=a=>[...new Set(a)];
 function build(plan,agenda,review,manual=[]){
  const tests=plan.testes||[],by=new Map(tests.map(t=>[t.id,t])),rows=new Map(agenda.rows.map(t=>[t.id,t])),crit=new Map((review.hypotheses||[]).map(h=>[h.id,h]));
  const branches=[],claimed=new Set();
  function add(id,title,roots,auto,anchor){
   const ids=new Set(),missing=new Set(),queue=roots.slice();
   while(queue.length){const k=queue.pop();if(ids.has(k)||missing.has(k))continue;const t=by.get(k);if(!t){missing.add(k);continue;}ids.add(k);queue.push(...dep(t));}
   const items=agenda.rows.filter(r=>ids.has(r.id));const h=crit.get(anchor);const counts={pronto:0,feito:0,erro:0,bloqueado:0};for(const r of items)counts[r.estado]++;
   const status=missing.size?'revisar vínculos':counts.erro?'erro a revisar':counts.pronto?'em investigação':counts.bloqueado?'aguarda dependências':items.length?'testes concluídos':'sem testes';
   const b={id,title,auto,roots,ids:[...ids].sort(),missing:[...missing].sort(),counts,status,interpretation:h?.estado||'Sem interpretação causal automática',detail:h?.msg||'Avalie evidências e alternativas; conclusão exige revisão.',next:missing.size?null:items.find(r=>r.estado==='pronto')||null};
   branches.push(b);for(const k of ids)claimed.add(k);
  }
  // Cada fonte é uma hipótese distinta. Empates, cruzamentos e contraprovas são associados à fonte correspondente.
  for(const t of tests.filter(t=>/^fonte\d+$/.test(t.id)).sort((a,b)=>a.id.localeCompare(b.id))){const suffix=t.id.slice(5),roots=[t.id,...['empate'+suffix,'cruza_'+t.id,'contra_'+t.id].filter(k=>by.has(k))];if(by.has('final'))roots.push('final');add('auto:'+t.id,t.titulo,roots,true,t.id);}
  for(const h of manual){if(!h||typeof h.id!=='string'||typeof h.title!=='string'||!Array.isArray(h.tests))continue;add('manual:'+h.id,h.title,uniq(h.tests),false,null);}
  for(const t of tests.filter(t=>!claimed.has(t.id)).sort((a,b)=>a.id.localeCompare(b.id))){if(claimed.has(t.id))continue;add('auto:'+t.id,t.titulo,[t.id],true,t.id);}
  const use=new Map();for(const b of branches)for(const id of b.ids){if(!use.has(id))use.set(id,[]);use.get(id).push(b.id);}
  const shared=[...use].filter(([,v])=>v.length>1).map(([id,branches])=>({id,title:by.get(id).titulo,branches,estado:rows.get(id)?.estado||'ausente'})).sort((a,b)=>a.id.localeCompare(b.id));
  const candidates=new Map();for(const b of branches)if(!b.missing.length)for(const k of b.ids){const row=rows.get(k);if(row?.estado!=='pronto')continue;if(!candidates.has(k))candidates.set(k,{...row,branches:[]});candidates.get(k).branches.push(b.id);}
  const parallel=[...candidates.values()].sort((a,b)=>b.score-a.score||a.id.localeCompare(b.id));
  return {branches,shared,parallel,blocked:!!review.blocked,warning:'Ramos podem coexistir; cobertura pode se sobrepor. Não some percentuais nem trate coincidência como causa.'};
 }
 function create(manual,plan,title,ids){title=String(title||'').trim();if(!title||title.length>160)throw Error('Informe um título de até 160 caracteres.');if(manual.length>=32)throw Error('Limite de 32 hipóteses manuais.');const tests=uniq(ids);if(!tests.length||tests.length>64||tests.some(id=>!plan.testes.some(t=>t.id===id)))throw Error('Selecione de 1 a 64 testes existentes.');let n=1;while(manual.some(h=>h.id===String(n)))n++;return [...manual,{id:String(n),title,tests}];}
 G.SQLHipoteses={build,create};
})(typeof window!=='undefined'?window:globalThis);
