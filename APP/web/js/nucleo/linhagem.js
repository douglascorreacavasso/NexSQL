// Linhagem sintática conservadora. Não pressupõe DDL nem unicidade de chaves.
'use strict';
(function(G){
 const U=s=>String(s||'').toUpperCase(), id=s=>typeof s==='string'&&/^[A-Za-z_][\w$]*$/.test(s);
 const unknown=motivo=>({estado:'indeterminada',origens:[],motivo});
 function analisar(est){
  const sig=est.sig, q=est.comandos.length===1&&est.comandos[0].consulta, fontes=[],relacoes=[],escopos=[];
  if(!q||q.invalida)return {fontes,relacoes,escopos,saidas:[]};
  const raw=(a,b)=>sig.slice(a,b).map(t=>t.v).join(' '), physical=f=>f.nomeCompleto&&f.nomeCompleto.split('.').every(id)&&!f.funcao&&!f.dicas?.length&&f.resto?.[0]===f.resto?.[1]&&/^[A-Za-z_][\w$]*(?:\s*\.\s*[A-Za-z_][\w$]*)*(?:\s+(?:AS\s+)?[A-Za-z_][\w$]*)?$/i.test(raw(f.ini,f.fim));
  const dedup=xs=>[...new Map(xs.map(x=>[JSON.stringify(x),x])).values()];
  function visit(sub, inherited, outer=null, depth=0){
   if(!sub||sub.invalida||depth>40)return {lookup:()=>unknown('Escopo inválido ou limite de profundidade.'),saidas:[]};
   const ctes=new Map(inherited), local=new Map(), entries=[], recursive=sig[sub.ini+1]?.up==='RECURSIVE';
   // Reserve all CTE names to prevent self/forward references being treated as tables.
   for(const c of sub.ctes)ctes.set(U(c.nome),null);
   for(const c of sub.ctes){
    const child=visit(c.q,ctes,null,depth+1);let model=child;
    const explicit=sig[c.ini+1]?.v==='(';
    if(explicit){const end=G.SQLEstrutura.fechaParen(sig,c.ini+1,c.fim), ts=sig.slice(c.ini+2,end), names=ts.filter((_,i)=>i%2===0).map(t=>t.v);
     const ok=end>0&&ts.length%2===1&&ts.every((t,i)=>i%2?t.v===',':id(t.v))&&new Set(names.map(U)).size===names.length&&names.length===child.saidas.length&&!child.saidas.some(s=>s.estrela);
     model={lookup:col=>{const n=names.findIndex(x=>U(x)===U(col));return ok&&n>=0?child.saidas[n].resultado:unknown('Lista de colunas CTE não resolvida.');}};
    }
    ctes.set(U(c.nome),recursive?null:model);
   }
   for(const f of sub.fontes){const alias=f.alias||f.tabela,name=f.nomeCompleto, a=U(alias);let entry;
    if(f.sub){const child=visit(f.sub,ctes,null,depth+1);entry={tipo:'derivada',lookup:child.lookup};if(f.resto?.[0]!==f.resto?.[1])entry={tipo:'derivada',lookup:()=>unknown('Lista de aliases ou sintaxe derivada não suportada.')};}
    else if(name&&!name.includes('.')&&ctes.has(U(name))){const c=ctes.get(U(name));entry={tipo:'cte',lookup:c?c.lookup:()=>unknown('CTE recursiva ou referência ainda não resolvida.')};}
    else if(physical(f))entry={tipo:'fisica',lookup:col=>id(col)?{estado:'direta',origens:[{tabela:name,coluna:col,caminho:[`${alias}.${col}`]}]}:unknown('Coluna não identificável.')};
    else entry={tipo:'indeterminada',lookup:()=>unknown('Fonte não suportada.')};
    entry={...entry,alias,f};entries.push(entry);local.set(a,local.has(a)?null:entry);
    fontes.push({tabela:name||f.tabela,alias,escopo:sub.ini,juncao:f.tipoJuncao,ligacao:f.onTexto||'',tipo:entry.tipo});
   }
   function resolve(qual,col){
    if(!id(col))return unknown('Curinga ou identificador não suportado.');
    if(!qual&&entries.length!==1)return unknown('Coluna sem qualificador em escopo com múltiplas ou nenhuma fonte.');
    const a=U(qual), e=qual?local.get(a):entries[0];
    if(!e){if(qual&&!local.has(a)&&outer)return outer(qual,col);return unknown('Alias ausente ou ambíguo.');}
    const r=e.lookup(col);if(e.tipo==='fisica')return r;
    return {...r,origens:r.origens.map(o=>({...o,caminho:[`${e.alias}.${col}`,...o.caminho]}))};
   }
   // Correlation is allowed only in scalar/predicate subqueries, not ordinary derived tables.
   for(const child of sub.subconsultas||[])if(!sub.fontes.some(f=>f.sub?.ini===child.ini))visit(child,ctes,resolve,depth+1);
   for(const u of sub.uniao||[])visit(u.q,ctes,outer,depth+1);
   const saidas=sub.itens.map(i=>{
    let resultado;
    if(i.estrela)resultado=unknown('Curinga: expansão exige catálogo do banco.');
    else if(i.simples&&i.refs.length===1&&/^(?:[A-Za-z_][\w$]*\s*\.\s*)?[A-Za-z_][\w$]*$/.test(i.texto))resultado=resolve(i.refs[0].qual,i.refs[0].col);
    else {const rs=i.refs.map(r=>resolve(r.qual,r.col));resultado={estado:i.sub||rs.some(r=>r.estado==='indeterminada'||r.estado==='parcial')?'parcial':'calculada',origens:dedup(rs.flatMap(r=>r.origens)),dependencias:rs.map(r=>r.estado),motivo:i.sub?'Subconsulta escalar: dependências internas aparecem em seu próprio escopo.':'Expressão, não uma coluna de passagem direta.'};}
    if(sub.uniao.length)resultado={...resultado,estado:'parcial',motivo:'Operação de conjuntos: origem de todos os ramos não consolidada.'};
    return {coluna:i.nomeSaida||i.texto,expressao:i.texto,estrela:i.estrela,resultado};
   });
   function lookup(col){
    if(sub.uniao.length)return unknown('Operação de conjuntos.');
    const hits=saidas.filter(s=>!s.estrela&&U(s.coluna)===U(col)), stars=saidas.filter(s=>s.estrela);
    if(hits.length===1&&!stars.length)return hits[0].resultado;
    if(hits.length||stars.length!==1||saidas.length!==1)return unknown('Saída ausente, duplicada ou curinga misturado a outras projeções.');
    const i=sub.itens[0], qual=i.refs[0]?.qual;
    if(i.texto!=='*'&&!/^[A-Za-z_][\w$]*\.\*$/.test(i.texto))return unknown('Curinga não suportado.');
    const r=resolve(qual,col);return r.estado==='direta'||r.estado==='via_curinga'?{...r,estado:'via_curinga',motivo:'Passagem por curinga único; existência da coluna depende do esquema.'}:r;
   }
   // Only equalities of pass-through columns between exactly two source aliases.
   for(let j=1;j<entries.length;j++){
    const {f,alias}=entries[j];if(!['INNER','LEFT','RIGHT','FULL'].includes(f.tipoJuncao)||!id(alias)||!local.get(U(alias)))continue;
    let peer=null, left=null,right=null, pairs=[],paths=[],ok=true;
    for(const term of (f.onTexto||'').split(/\s+AND\s+/i)){
     const m=term.trim().match(/^([A-Za-z_][\w$]*)\.([A-Za-z_][\w$]*)\s*=\s*([A-Za-z_][\w$]*)\.([A-Za-z_][\w$]*)$/);if(!m){ok=false;break;}
     let [,a,x,b,y]=m;if(U(a)===U(alias))[a,x,b,y]=[b,y,a,x];
     if(U(b)!==U(alias)||U(a)===U(b)||!entries.slice(0,j).some(e=>U(e.alias)===U(a))||!local.get(U(a))||(peer&&peer!==U(a))){ok=false;break;}peer=U(a);
     const l=resolve(a,x),r=resolve(b,y);if(![l,r].every(z=>['direta','via_curinga'].includes(z.estado)&&z.origens.length===1)){ok=false;break;}
     const [lo,ro]=[l.origens[0],r.origens[0]];if(lo.tabela===ro.tabela||(left&&left!==lo.tabela)||(right&&right!==ro.tabela)){ok=false;break;}left=lo.tabela;right=ro.tabela;pairs.push([lo.coluna,ro.coluna]);paths.push({esquerda:lo.caminho,direita:ro.caminho,condicional:l.estado==='via_curinga'||r.estado==='via_curinga'});
    }
    if(ok&&pairs.length&&new Set(pairs.map(p=>U(p[0]))).size===pairs.length&&new Set(pairs.map(p=>U(p[1]))).size===pairs.length)relacoes.push({esquerda:left,direita:right,pares:pairs,juncao:f.tipoJuncao,escopo:sub.ini,expressao:f.onTexto,linhagem:paths,derivada:paths.some(p=>p.esquerda.length>1||p.direita.length>1)});
   }
   const refs=[];for(const [cl,p] of Object.entries(sub.partes)){for(const ref of p?.refs||[])refs.push({clausula:cl,ref:`${ref.qual?ref.qual+'.':''}${ref.col}`,resultado:resolve(ref.qual,ref.col)});}
   for(const f of sub.fontes)for(const ref of f.onRefs||[])refs.push({clausula:'on',ref:`${ref.qual?ref.qual+'.':''}${ref.col}`,resultado:resolve(ref.qual,ref.col)});
   escopos.push({escopo:sub.ini,saidas,refs});return {lookup,saidas};
  }
  const root=visit(q,new Map());return {fontes,relacoes,escopos,saidas:root.saidas};
 }
 G.SQLLinhagem={analisar};
})(typeof window!=='undefined'?window:globalThis);
