// Reaplica somente famílias inequívocas; não copia SQL nem evidências.
'use strict';
(function(G){
 function recommend(recipes,agenda,plan){
  const rows=agenda.rows||[],tests=plan.testes||[], by=new Map(rows.map(r=>[r.id,r]));
  const out=[];
  for(const r of recipes||[]){
   const mapped=new Map();let next=null;
   for(const s of r.passos||[]){
    if(['manual','outro'].includes(s.familia))break;
    const candidates=rows.filter(x=>x.grupo===s.familia);
    if(candidates.length!==1||(r.passos||[]).filter(x=>x.familia===s.familia).length!==1)break;
    const x=candidates[0],t=tests.find(z=>z.id===x.id);if(!t)break;
    const expected=(s.depende||[]).map(n=>mapped.get(n));if(expected.some(v=>!v))break;
    const actual=[...new Set([...(t.depends||[]),...(t.parent?[t.parent]:[])])];
    if(actual.length!==expected.length||actual.some(v=>!expected.includes(v)))break;
    mapped.set(s.n,x.id);
    if(x.estado==='feito')continue;
    if(x.estado==='pronto')next=x;
    break;
   }
   out.push({id:r.id,rev:r.rev,passos:(r.passos||[]).length,next,matched:mapped.size});
  }
  return out;
 }
 G.SQLReceitasInvestigativas={recommend};
})(typeof window!=='undefined'?window:globalThis);
