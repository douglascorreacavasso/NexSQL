// Evolução assistida: edição localizada, nunca execução automática.
'use strict';
(function(G){
 const U=x=>String(x||'').toUpperCase(), id=x=>typeof x==='string'&&/^[A-Za-z_][A-Za-z0-9_$]*$/.test(x)&&!G.SQLLex.PALAVRAS.has(U(x))&&!G.SQLLex.TIPOS.has(U(x)), table=x=>typeof x==='string'&&x.split('.').length<=3&&x.split('.').every(id);
 function inspect(sql){
  if(typeof sql!=='string'||!sql.trim()||sql.length>100000)throw Error('Informe um SELECT de até 100 mil caracteres.');
  const e=G.SQLEstrutura.analisar(sql),s=e.sig,q=e.comandos[0]?.consulta;
  let depth=0;for(const t of s){if(t.v==='(')depth++;if(t.v===')'&&--depth<0)throw Error('Parênteses inválidos.');}
  if(depth||e.tokens.some(t=>t.aberto||t.tipo==='comentario')||e.comandos.length!==1||!q||q.invalida||s[0]?.up!=='SELECT'||s.some((t,i)=>t.v===';'&&i!==s.length-1)||s.some(t=>t.tipo==='chave'&&/^(INSERT|UPDATE|DELETE|MERGE|DROP|CREATE|ALTER|TRUNCATE|EXEC|EXECUTE|INTO|CALL|GRANT|REVOKE|OUTPUT|FOR)$/.test(t.up)))throw Error('Edição automática limitada a um SELECT de leitura sem comentários, comandos adicionais ou bloqueios.');
  if(!q.partes.from||q.repetidas||q.ctes.length||q.uniao.length||q.distinct||q.top||Object.keys(q.partes).some(k=>!['select','from','where','orderBy'].includes(k))||q.itens.some(i=>i.estrela||i.agregado||i.janela||i.sub||!i.nomeSaida||!id(i.nomeSaida))||q.virgulaJoin||!q.fontes.length)throw Error('Estrutura fora do subconjunto seguro: SELECT com projeções nomeadas, sem DISTINCT, agregação, curinga externo, paginação ou UNION.');
  const aliases=q.fontes.map(f=>({alias:f.alias||f.tabela,tabela:f.nomeCompleto||null,derivada:!!f.sub}));
  if(aliases.some(a=>!id(a.alias))||new Set(aliases.map(a=>U(a.alias))).size!==aliases.length||q.fontes.some(f=>f.funcao||f.using||f.dicas?.length||f.resto?.[0]!==f.resto?.[1]||(!f.sub&&!table(f.nomeCompleto))||!['FROM','INNER','LEFT','RIGHT','FULL'].includes(f.tipoJuncao)))throw Error('Fontes ou aliases não suportados.');
  const names=q.itens.map(i=>i.nomeSaida);if(new Set(names.map(U)).size!==names.length)throw Error('Nomes de saída repetidos.');
  return {sql,e,s,q,aliases,names};
 }
 function candidates(sql,edges){const {aliases}=inspect(sql),out=[];for(const a of aliases.filter(x=>!x.derivada))for(const edge of edges||[]){const direct=U(edge.a)===U(a.tabela),reverse=U(edge.b)===U(a.tabela);if(direct===reverse)continue;const target=direct?edge.b:edge.a,pairs=direct?edge.pares:(edge.pares||[]).map(p=>[p[1],p[0]]);if(!table(target)||aliases.some(x=>U(x.tabela)===U(target))||!Array.isArray(pairs)||!pairs.length||pairs.some(p=>!Array.isArray(p)||p.length!==2||!p.every(id)))continue;out.push({alias:a.alias,tabela:target,pares:pairs,edge:edge.id,estado:edge.estado||'Relação observada; validar'});}return out;}
 function propose(sql,opt){const {q,s,aliases,names}=inspect(sql);const source=aliases.find(a=>U(a.alias)===U(opt.alias));if(!source||!id(opt.coluna))throw Error('Selecione um alias existente e informe uma coluna simples.');const edits=[],warnings=['Proposta não executada. Confirme existência, tipo e regra de negócio das colunas no ambiente autorizado.'];let resultNames=names.slice();const add=(pos,text)=>edits.push([pos,text]);const end=k=>s[k-1].fim;
  if(opt.kind==='coluna'||opt.kind==='join'){
   if(!id(opt.saida)||names.some(n=>U(n)===U(opt.saida)))throw Error('Informe um nome de saída novo, simples e distinto.');let a=source.alias;
   if(opt.kind==='join'){
    const rel=opt.relacao;if(!rel||U(rel.alias)!==U(source.alias)||source.derivada||!table(rel.tabela)||!id(opt.novoAlias)||aliases.some(x=>U(x.alias)===U(opt.novoAlias)||U(x.tabela)===U(rel.tabela))||!Array.isArray(rel.pares)||!rel.pares.length||rel.pares.some(p=>!Array.isArray(p)||p.length!==2||!p.every(id)))throw Error('Relação ou alias novo inválido.');
    // Avoid modifying name resolution in previously unqualified expressions or correlated scopes.
    const refs=[...q.itens.flatMap(i=>i.refs),...q.fontes.flatMap(f=>f.onRefs||[]),...Object.values(q.partes).flatMap(p=>p?.refs||[]),...(q.partes.orderBy?.itens||[]).flatMap(i=>i.refs||[])];
    if(refs.some(r=>!r.qual)||q.subconsultas.length||q.fontes.some(f=>f.sub))throw Error('JOIN automático exige referências qualificadas e ausência de subconsultas; use uma revisão manual para este caso.');
    if(!['LEFT','INNER'].includes(opt.join))throw Error('Escolha LEFT ou INNER JOIN.');a=opt.novoAlias;add(end(q.partes.from.fim),`\n${opt.join} JOIN ${rel.tabela} ${a} ON ${rel.pares.map(p=>`${source.alias}.${p[0]} = ${a}.${p[1]}`).join(' AND ')}`);warnings.push('JOIN pode multiplicar linhas'+(opt.join==='INNER'?' ou eliminar registros sem par':'')+'. Relação histórica não comprova cardinalidade nem reproduz filtros de vigência.');
   }
   add(end(q.listaFim),`,\n       ${a}.${opt.coluna} AS ${opt.saida}`);resultNames.push(opt.saida);
  }else if(opt.kind==='filtro'){
   const op=opt.operador;let cond=`${source.alias}.${opt.coluna} ${op}`;
   if(['IS NULL','IS NOT NULL'].includes(op)){}else if(['=','<>','>','>=','<','<='].includes(op)){
    const v=String(opt.valor??'');if(opt.tipo==='numero'){if(!/^-?\d+(?:\.\d+)?$/.test(v))throw Error('Número inválido.');cond+=' '+v;}else if(opt.tipo==='texto'){if(v.length>200||/[\\\x00-\x1f]/.test(v))throw Error('Texto inválido ou não portátil.');cond+=" '"+v.replace(/'/g,"''")+"'";}else throw Error('Tipo de valor inválido.');
   }else throw Error('Operador não suportado.');
   const w=q.partes.where;if(w){add(s[w.ini].ini,'(');add(end(w.fim),`) AND (${cond})`);}else add(end(q.partes.from.fim),`\nWHERE ${cond}`);warnings.push('Filtro altera intencionalmente a população; diferenças não significam necessariamente erro.');
  }else throw Error('Operação desconhecida.');
  let candidate=sql;for(const [pos,t] of edits.sort((a,b)=>b[0]-a[0]))candidate=candidate.slice(0,pos)+t+candidate.slice(pos);
  inspect(candidate);return {versao:1,original:sql,candidato:candidate,tipo:opt.kind,saidasAntes:names,saidasDepois:resultNames,avisos:warnings};
 }
 async function compare(p,before,after){if(!p||!p.original||!p.candidato)throw Error('Gere a proposta primeiro.');for(const t of [before,after])if(typeof t!=='string'||!t.trim()||new TextEncoder().encode(t).length>10_000_000)throw Error('Cole os dois resultados com cabeçalho, até 10 MB cada.');
  const [a,b]=await Promise.all([before,after].map(x=>G.SQLTabela.lerTexto(x,{cabecalho:true,preservarVazias:true})));for(const t of [a,b])if(t.n>200000||t.avisos.length||t.nomes.some(x=>!x)||new Set(t.nomes.map(U)).size!==t.nomes.length)throw Error('Resultado irregular ou acima de 200 mil linhas.');
  const an=a.nomes.map(U),bn=b.nomes.map(U);if(an.length!==p.saidasAntes.length||bn.length!==p.saidasDepois.length||p.saidasAntes.some(n=>!an.includes(U(n)))||p.saidasDepois.some(n=>!bn.includes(U(n))))throw Error('Cabeçalhos não correspondem às saídas esperadas da proposta.');
  const counts=(t,ix)=>{const m=new Map();for(let i=0;i<t.n;i++){const r=t.linha(i),k=JSON.stringify(ix.map(j=>r[j]));m.set(k,(m.get(k)||0)+1);}return m;};const x=counts(a,an.map((_,i)=>i)),y=counts(b,an.map(n=>bn.indexOf(n)));let removed=0,added=0;for(const [k,n] of x)removed+=Math.max(0,n-(y.get(k)||0));for(const [k,n] of y)added+=Math.max(0,n-(x.get(k)||0));return {antes:a.n,depois:b.n,ocorrenciasRemovidas:removed,ocorrenciasAdicionadas:added,preservado:removed===0&&added===0,estado:removed===0&&added===0?'Multiconjunto anterior preservado nesta amostra':p.tipo==='filtro'&&added===0?'Redução observada compatível com filtro; validar regra':'Diferenças nas colunas originais; revisar',limite:'Comparação textual por multiconjunto, incluindo repetições. Não comprova equivalência futura; mesma população, parâmetros, formato e instante são responsabilidade do analista. Exporte NULL explicitamente; uma linha final vazia de uma única coluna pode ser indistinguível do terminador.'};
 }
 G.SQLEvolucao={inspect,candidates,propose,compare};
})(typeof window!=='undefined'?window:globalThis);
