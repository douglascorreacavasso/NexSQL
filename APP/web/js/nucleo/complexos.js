// Inventário de escopos e diagnósticos conservadores de consultas complexas. Sem execução automática.
'use strict';
(function(G){
 const U=x=>String(x||'').toUpperCase(), id=x=>/^[A-Za-z_][A-Za-z0-9_]*$/.test(x||'')&&!G.SQLLex.PALAVRAS.has(U(x))&&!G.SQLLex.TIPOS.has(U(x));
 const req=(v,m)=>{if(!v)throw Error(m);};
 function analyze(sql){
  req(typeof sql==='string'&&sql.trim()&&sql.length<=100000,'Informe um SELECT de até 100 mil caracteres.');
  const e=G.SQLEstrutura.analisar(sql),s=e.sig,root=e.comandos[0]?.consulta;let depth=0;
  for(const t of s){if(t.v==='(')depth++;if(t.v===')')depth--;req(depth>=0&&depth<=40,'Parênteses inválidos ou profundidade acima de 40.');}
  req(!depth&&e.comandos.length===1&&root&&!root.invalida&&['SELECT','WITH'].includes(s[0]?.up)&&!e.tokens.some(t=>t.aberto||t.tipo==='comentario')&&!s.some((t,i)=>t.v===';'&&i!==s.length-1||t.tipo==='chave'&&/^(INSERT|UPDATE|DELETE|MERGE|DROP|CREATE|ALTER|TRUNCATE|EXEC|EXECUTE|INTO|CALL|GRANT|REVOKE|OUTPUT|FOR|LOCK|GO|OPTION|APPLY|REPLACE)$/.test(t.up)),'Somente um SELECT de leitura sem comentários, bloqueios ou comandos adicionais.');
  const scopes=[],tests=[],seen=new Set(),raw=(a,b)=>a<b?sql.slice(s[a].ini,s[b-1].fim):'',end=q=>q.uniao.length?end(q.uniao.at(-1).q):q.fim;
  const refs=q=>[...q.itens.flatMap(i=>i.refs||[]),...q.fontes.flatMap(f=>f.onRefs||[]),...Object.values(q.partes).flatMap(p=>p?.refs||[]),...Object.values(q.partes).flatMap(p=>(p?.itens||[]).flatMap(i=>i.refs||[]))];
  const children=q=>[...q.fontes.filter(f=>f.sub).map(f=>f.sub),...q.subconsultas.filter(c=>!q.fontes.some(f=>f.sub?.ini===c.ini)),...q.uniao.map(u=>u.q)];
  const local=q=>new Set(q.fontes.map(f=>U(f.alias||f.tabela)));
  function closed(q,outer=new Set()){
   if(q.invalida||q.ctes.length||q.repetidas||q.virgulaJoin||q.fontes.some(f=>f.funcao||f.using||f.dicas?.length||f.resto?.[0]!==f.resto?.[1]||!id(f.alias||f.tabela)))return false;
   const names=local(q);if(names.size!==q.fontes.length)return false;
   if(refs(q).some(r=>!r.qual?(r.col!=='*'):!names.has(U(r.qual))&&!outer.has(U(r.qual))))return false;
   return children(q).every(c=>closed(c,q.fontes.some(f=>f.sub?.ini===c.ini)||q.uniao.some(u=>u.q===c)?outer:new Set([...outer,...names])));
  }
  const forbidden=s.some(t=>t.tipo==='aspas'||t.tipo==='nomeq'||t.tipo==='variavel'||t.tipo==='op'&&['?',':','$',':='].includes(t.v))||s[1]?.up==='RECURSIVE';
  const prefix=root.ctes.length?raw(root.ini,root.partes.select)+'\n':'';
  const hasSet=q=>q.uniao.length>0;
  const rootNames=new Set(root.ctes.map(c=>U(c.nome)));
  // Unknown or forward CTE names and recursive definitions never become independent probes.
  let cteOK=!!prefix&&!forbidden&&root.ctes.every(c=>id(c.nome));const prior=new Set();
  function sourceNames(q){return [...q.fontes.filter(f=>!f.sub).map(f=>U(f.nomeCompleto)),...children(q).flatMap(sourceNames)];}
  for(const c of root.ctes){if(c.q.invalida||sourceNames(c.q).some(n=>rootNames.has(n)&&!prior.has(n)))cteOK=false;prior.add(U(c.nome));}
  const safePrefix=!prefix||cteOK;
  function add(scope,label,query,detail=null){if(tests.length>=64)return;tests.push({id:'T'+(tests.length+1),scope:scope.id,label,sql:query,detail});}
  function wrapOK(q){const names=q.itens.map(i=>i.nomeSaida);return !q.invalida&&!q.repetidas&&!q.top&&!Object.keys(q.partes).some(k=>['orderBy','limit','offset','fetch','window','option','for','into'].includes(k))&&q.fontes.length>0&&((q.itens.length===1&&q.itens[0].estrela&&q.fontes.length===1&&!q.fontes[0].sub)||names.every(id)&&new Set(names.map(U)).size===names.length)&&q.uniao.every(u=>wrapOK(u.q)&&u.q.itens.length===q.itens.length);}
  function visit(q,kind,parent,ancestors,name,fullEnd,allowProbe=true){
   if(!q||seen.has(q.ini))return;seen.add(q.ini);req(scopes.length<64,'Máximo de 64 escopos.');
   const scope={id:'Q'+scopes.length,parent:parent?.id??null,kind,name:name||'',sql:raw(q.ini,fullEnd||end(q)),fontes:q.fontes.map(f=>({tabela:f.nomeCompleto||'(subconsulta)',alias:f.alias||f.tabela})),externas:[],indeterminadas:[],operacoes:[],notas:[]};scopes.push(scope);
   if(q.invalida){scope.notas.push('Escopo não interpretado.');return;}
   const names=local(q);for(const r of refs(q)){if(r.qual&&!names.has(U(r.qual))){const v=r.qual+'.'+r.col;if(ancestors.has(U(r.qual)))scope.externas.push(v);else scope.indeterminadas.push(v);}else if(!r.qual&&r.col!=='*')scope.indeterminadas.push(r.col);}
   scope.externas=[...new Set(scope.externas)];scope.indeterminadas=[...new Set(scope.indeterminadas)];
   if(q.itens.some(i=>i.agregado))scope.operacoes.push('Agregação');if(q.partes.groupBy)scope.operacoes.push('GROUP BY');if(q.partes.having)scope.operacoes.push('HAVING');if(q.distinct)scope.operacoes.push('DISTINCT');if(q.itens.some(i=>i.janela))scope.operacoes.push('Função de janela');if(q.uniao.length)scope.operacoes.push(...q.uniao.map(u=>u.tipo));if(q.partes.where)scope.operacoes.push('WHERE');
   if(scope.externas.length)scope.notas.push('Correlacionada: não executar isoladamente; preserve o contexto externo.');if(scope.indeterminadas.length)scope.notas.push('Referências não qualificadas ou não resolvidas: exigem verificação de escopo e esquema.');
   if(!forbidden&&safePrefix&&allowProbe){
    if(kind==='CTE'&&cteOK&&id(name)&&root.ctes.some(c=>c.nome===name&&c.q===q)){
     const c=root.ctes.find(c=>c.q===q);add(scope,'Contagem da saída da CTE (com definições anteriores)',raw(root.ini,c.fim)+'\nSELECT COUNT(*) AS N FROM '+name);
    }else if(['Derivada','Ramo de conjunto'].includes(kind)&&closed(q)&&wrapOK(q)&&!q.ctes.length){
     add(scope,'Contagem da saída completa do escopo',prefix+'SELECT COUNT(*) AS N FROM (\n'+raw(q.ini,fullEnd||end(q))+'\n) NEX_SCOPE');
    }
    if(kind==='Principal'&&!q.uniao.length&&closed({...q,ctes:[]})&&wrapOK(q)&&(q.distinct||q.partes.groupBy||q.itens.some(i=>i.agregado||i.janela))){
     add(scope,'Contagem da saída complexa (projeção preservada)',prefix+'SELECT COUNT(*) AS N FROM (\n'+raw(q.partes.select,q.fim)+'\n) NEX_SCOPE');
     if(q.partes.groupBy&&q.partes.having)add(scope,'Contagem antes do HAVING (agrupamento preservado)',prefix+'SELECT COUNT(*) AS N FROM (\n'+raw(q.partes.select,q.partes.having.pos)+'\n) NEX_SCOPE');
     if(q.itens.some(i=>i.janela))scope.notas.push('A contagem não verifica o valor ou ordenação da função de janela.');
    }
    // Parent population diagnostic keeps every correlated predicate inside its own scope.
    if(kind==='Derivada'&&!q.ctes.length&&!q.uniao.length&&!q.distinct&&!q.top&&q.fontes.length===1&&!q.fontes[0].sub&&q.partes.where&&!q.itens.some(i=>i.agregado||i.janela||i.sub)&&Object.keys(q.partes).every(k=>['select','from','where'].includes(k))&&closed(q)){
     const from=raw(q.partes.from.pos,q.partes.from.fim),where=raw(q.partes.where.pos,q.partes.where.fim),sel=prefix+'SELECT COUNT(*) AS N '+from;
     add(scope,'População de entrada (antes do WHERE interno)',sel);add(scope,'População selecionada (WHERE interno intacto)',sel+'\n'+where);
     const child=q.subconsultas.length===1?q.subconsultas[0]:null,f=q.fontes[0],a=f.alias||f.tabela;
     if(child&&!child.uniao.length&&!child.ctes.length&&child.fontes.length===1&&!child.fontes[0].sub&&child.itens.length===1&&child.partes.where&&Object.keys(child.partes).every(k=>['select','from','where'].includes(k))){
      const w=s.slice(q.partes.where.ini,q.partes.where.fim),i=s.slice(child.itens[0].ini,child.itens[0].fimExpr),b=child.fontes[0].alias||child.fontes[0].tabela;
      const outside=refs(child).filter(r=>U(r.qual)===U(a)),key=outside[0]?.col;
      const matches=w.length>6&&U(w[0].v)===U(a)&&w[1].v==='.'&&id(w[2].v)&&w[3].v==='='&&w[4].v==='('&&w[5]===s[child.ini]&&w.at(-1).v===')'&&s[child.fim]===w.at(-1)&&i.length===6&&i[0].up==='MAX'&&i[1].v==='('&&U(i[2].v)===U(b)&&i[3].v==='.'&&id(i[4].v)&&i[5].v===')'&&id(key)&&outside.every(r=>U(r.col)===U(key));
      if(matches){const v=a+'.'+w[2].v,k=a+'.'+key;const detail='SELECT '+k+' AS K1, '+v+' AS VALOR, COUNT(*) AS N '+from+'\n'+where+'\nGROUP BY '+k+', '+v+'\nHAVING COUNT(*) > 1';add(scope,'Grupos de candidatos repetidos após MAX correlacionado',prefix+'SELECT COUNT(*) AS N FROM (\n'+detail+'\n) NEX_GROUPS',prefix+detail);scope.notas.push('MAX pode selecionar várias linhas. O diagnóstico mantém a correlação e o WHERE interno originais; grupos repetidos não provam que a multiplicidade chega ao resultado final.');}
     }
    }
   }
   for(const c of q.ctes)visit(c.q,'CTE',scope,new Set(),c.nome,end(c.q),allowProbe&&q===root);
   for(const f of q.fontes)if(f.sub)visit(f.sub,'Derivada',scope,new Set(),f.alias,end(f.sub),allowProbe&&kind!=='CTE'&&(!q.ctes.length||q===root));
   for(const c of q.subconsultas)if(!q.fontes.some(f=>f.sub?.ini===c.ini))visit(c,'Subconsulta de expressão',scope,new Set([...ancestors,...names]),c.onde,end(c),false);
   for(const u of q.uniao)visit(u.q,'Ramo de conjunto',scope,ancestors,u.tipo,end(u.q),false);
  }
  visit(root,'Principal',null,new Set(),'');
  // Root set diagnostic wraps the complete set and, when safe, each individual branch.
  if(hasSet(root)&&!forbidden&&safePrefix){const branches=[];for(let q=root;q;q=q.uniao[0]?.q)branches.push(q);const ok=branches.every(q=>!q.top&&!q.partes.orderBy&&!q.partes.limit&&!q.partes.offset&&!q.partes.fetch&&!q.repetidas&&q.itens.length===root.itens.length&&q.itens.every(i=>!i.estrela&&id(i.nomeSaida))&&new Set(q.itens.map(i=>U(i.nomeSaida))).size===q.itens.length);
   // For root CTE, inspect main branch without its definitions; CTEs remain attached to each diagnostic.
   if(ok&&branches.every(q=>closed({...q,ctes:[],uniao:[]}))){for(const q of branches){const sc=scopes.find(x=>x.sql===raw(q.ini,end(q)))||scopes[0];add(sc,'Contagem do ramo individual (sem operação de conjunto)',prefix+'SELECT COUNT(*) AS N FROM (\n'+raw(q.partes.select,q.fim)+'\n) NEX_BRANCH');}add(scopes[0],'Contagem do conjunto completo',prefix+'SELECT COUNT(*) AS N FROM (\n'+raw(root.partes.select,end(root))+'\n) NEX_SET');}
  }
  return {versao:1,scopes,tests,avisos:[...(forbidden?['Marcadores, identificadores delimitados ou WITH RECURSIVE: diagnósticos automáticos desativados.']:[]),...(!safePrefix?['Dependência de CTE recursiva, futura ou não suportada: diagnósticos desativados.']:[])],limite:'Inventário sintático; não é plano físico. Consultas de contagem podem ser caras e omitem avaliação de projeções não necessárias pelo otimizador. Execute manualmente em leitura autorizada, na mesma fotografia e com os mesmos parâmetros. Contagens de escopos diferentes não são diretamente comparáveis. Não comprova causalidade nem equivalência.'};
 }
 function evidence(text){const s=String(text).trim();const m=s.match(/^(?:N\s*\r?\n)?(\d+)$/i);req(m&&Number.isSafeInteger(Number(m[1])),'Informe uma contagem inteira não negativa (ou cabeçalho N e uma linha).');return Number(m[1]);}
 G.SQLComplexos={analyze,evidence};
})(typeof window!=='undefined'?window:globalThis);
