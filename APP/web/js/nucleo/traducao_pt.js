// Tradução estática, conservadora e somente leitura. Nunca executa ou reescreve SQL.
'use strict';
(function(G){
 const kw=(t,x)=>t?.tipo==='chave'&&t.up===x, par=(t,x)=>t?.tipo==='pont'&&t.v===x;
 const raw=(sql,t)=>t.length?sql.slice(t[0].ini,t.at(-1).fim):'';
 const ops={'=':'é igual a','<>':'é diferente de','!=':'é diferente de','>':'é maior que','<':'é menor que','>=':'é maior ou igual a','<=':'é menor ou igual a'};
 const simple=t=>t.length===1&&(['nome','nomeq','numero','texto','odbc','variavel'].includes(t[0].tipo)||kw(t[0],'NULL'))||t.length===3&&G.SQLLex.ehNome(t[0])&&par(t[1],'.')&&G.SQLLex.ehNome(t[2]);
 function structure(t){let d=0,cas=0,between=false,ors=[],ands=[],close=-1;for(let i=0;i<t.length;i++){const a=t[i];if(par(a,'(')){d++;continue;}if(par(a,')')){d--;if(d===0&&close<0)close=i;if(d<0)return null;continue;}if(d)continue;if(kw(a,'CASE')){cas++;continue;}if(kw(a,'END')&&cas){cas--;continue;}if(cas)continue;if(kw(a,'BETWEEN')){if(between)return null;between=true;continue;}if(kw(a,'AND')){if(between)between=false;else ands.push(i);}if(kw(a,'OR')){if(between)return null;ors.push(i);}if(kw(a,'XOR')||a.tipo==='op'&&['||','&&',':='].includes(a.v))return null;}return d||cas||between?null:{ors,ands,close};}
 function condition(sql,t,depth=0){const text=raw(sql,t),fallback={kind:'literal',sql:text,frase:'Condição SQL mantida literalmente (interpretação parcial): '+text};if(!t.length||depth>40)return fallback;const st=structure(t);if(!st)return fallback;
  if(par(t[0],'(')&&st.close===t.length-1)return condition(sql,t.slice(1,-1),depth+1);
  for(const [points,kind] of [[st.ors,'OR'],[st.ands,'AND']])if(points.length){let start=0;const children=[];for(const end of [...points,t.length]){if(end===start)return fallback;children.push(condition(sql,t.slice(start,end),depth+1));start=end+1;}return {kind,sql:text,children,frase:(kind==='AND'?'Todas as condições: ':'Pelo menos uma das condições: ')+children.map(c=>'('+c.frase+')').join(kind==='AND'?' E ':' OU ')};}
  if(kw(t[0],'NOT')){const c=condition(sql,t.slice(1),depth+1);return {kind:'NOT',sql:text,children:[c],frase:'Negação SQL de ('+c.frase+'); UNKNOWN continua UNKNOWN.'};}
  const i=t.findIndex(a=>kw(a,'IS'));if(i>0&&simple(t.slice(0,i))&&kw(t.at(-1),'NULL')&&(t.length===i+2||t.length===i+3&&kw(t[i+1],'NOT')))return {kind:'atom',sql:text,frase:raw(sql,t.slice(0,i))+(t.length===i+3?' não é NULL':' é NULL')};
  const j=t.findIndex(a=>kw(a,'BETWEEN'));if(j>0){const neg=kw(t[j-1],'NOT'),a=t.slice(0,neg?j-1:j),k=t.findIndex((x,i)=>i>j&&kw(x,'AND'));if(k>j&&simple(a)&&simple(t.slice(j+1,k))&&simple(t.slice(k+1)))return {kind:'atom',sql:text,frase:raw(sql,a)+(neg?' está fora do intervalo de ':' está entre ')+raw(sql,t.slice(j+1,k))+' e '+raw(sql,t.slice(k+1))+' (limites inclusivos)'};}
  const k=t.findIndex(a=>a.tipo==='op'&&ops[a.v]);if(k>0&&simple(t.slice(0,k))&&simple(t.slice(k+1))){if(kw(t[0],'NULL')||kw(t.at(-1),'NULL'))return {kind:'atom',sql:text,frase:text+' resulta UNKNOWN na lógica SQL padrão, não TRUE nem FALSE'};return {kind:'atom',sql:text,frase:raw(sql,t.slice(0,k))+' '+ops[t[k].v]+' '+raw(sql,t.slice(k+1))};}
  return fallback;
 }
 const join={FROM:'Fonte inicial',INNER:'Mantém somente combinações com correspondência',LEFT:'Preserva as linhas do lado esquerdo neste estágio; o WHERE posterior pode eliminá-las',RIGHT:'Preserva as linhas do lado direito neste estágio; filtros posteriores podem eliminá-las',FULL:'Preserva linhas sem correspondência de ambos os lados neste estágio',CROSS:'Combina todas as linhas dos dois lados'};
 const state={direta:'origem direta inferida',via_curinga:'origem inferida via curinga, confirme o esquema',calculada:'expressão calculada',parcial:'origem parcial',indeterminada:'origem indeterminada'};
 // Small explicit projection grammar; preserve unknown expressions instead of guessing.
 function projection(sql,s,i){const t=s.slice(i.ini,i.fimExpr),text=raw(sql,t),f=t[0]?.up;
  if(i.estrela)return 'Projeta as colunas abrangidas pelo curinga '+text+'; depende do esquema.';
  if(i.simples)return 'Apresenta a coluna '+text+'.';
  if(i.janela)return 'Cálculo de janela '+text+'; não elimina linhas por si só.';
  if(i.temCase)return 'Classificação condicional na ordem dos WHEN; usa ELSE (ou NULL se omitido) quando nenhuma condição é verdadeira. Expressão: '+text;
  if(i.sub)return 'Valor de subconsulta; cardinalidade e dependências precisam ser revisadas. Expressão: '+text;
  if(['COUNT','SUM','AVG','MIN','MAX'].includes(f)&&par(t[1],'(')&&par(t.at(-1),')')&&structure(t.slice(2,-1))){const a=t.slice(2,-1),distinct=kw(a[0],'DISTINCT'),b=distinct?a.slice(1):a;const val=raw(sql,b);if(f==='COUNT'&&a.length===1&&a[0].v==='*')return 'Conta todas as linhas da população ou grupo (COUNT(*)), incluindo linhas com NULL.';if(simple(b))return (f==='COUNT'?(distinct?'Conta valores distintos não nulos de ':'Conta valores não nulos de '):({SUM:'Soma',AVG:'Média',MIN:'Menor valor',MAX:'Maior valor'}[f])+' de ')+(distinct&&f!=='COUNT'?'valores distintos de ':'')+val+'. '+(f==='COUNT'?'':'Desconsidera NULL; pode retornar NULL se não houver valores não nulos.');}
  if(t.length===1&&['texto','numero','odbc'].includes(t[0].tipo))return 'Valor literal '+text+'.';
  return 'Expressão SQL preservada para revisão: '+text;
 }
 function directDelimited(q,s,i){ // Only exact qualified physical references; never flatten a CTE or derived source.
  if(!i?.simples||i.estrela||q.ctes.length||q.uniao.length)return null;
  const t=s.slice(i.ini,i.fimExpr),name=x=>x?.tipo==='nomeq'?x.nome:x?.tipo==='nome'?x.v:null;
  if(t.length!==3||!par(t[1],'.')||!name(t[0])||!name(t[2])||!t.some(x=>x.tipo==='nomeq'))return null;
  const matches=q.fontes.filter(f=>(f.alias||f.tabela)===name(t[0]));const f=matches[0];if(matches.length!==1||f.sub||f.funcao||!f.nomeCompleto||!f.nomeCompleto.split('.').every(x=>/^[A-Za-z_][\w$]*$/.test(x))||!(/^[A-Za-z_][\w$]*$/.test(name(t[2]))))return null;
  // Reject literal dots inside quoted table names and any ambiguous source syntax.
  if(s.slice(f.ini,f.fim).some(x=>x.tipo==='nomeq'&&!/^[A-Za-z_][\w$]*$/.test(x.nome)))return null;
  return {estado:'direta',origens:[{tabela:f.nomeCompleto,coluna:name(t[2]),caminho:[name(t[0])+'.'+name(t[2])]}]};
 }
 const sentence=(name,body)=>({titulo:name,texto:body});
 function explain(sql,context={}){
  if(typeof sql!=='string'||!sql.trim()||sql.length>100000)throw Error('Informe um SELECT de até 100 mil caracteres.');
  const complex=G.SQLComplexos.analyze(sql),e=G.SQLEstrutura.analisar(sql),q=e.comandos[0].consulta,s=e.sig;
  const lineage=G.SQLLinhagem.analisar(e),rules=Array.isArray(context.rules)?context.rules.filter(x=>x.ativo===true):[],entries=Array.isArray(context.entries)?context.entries.filter(x=>x.ativo===true):[];
  const business=G.SQLNegocio.analisar(sql,rules),risk=G.SQLPreventivo.analyze(sql).risks;
  const projections=lineage.saidas.map((x,i)=>{const o=directDelimited(q,s,q.itens[i])||x.resultado,terms=(o.origens||[]).flatMap(a=>entries.filter(g=>g.tabela===a.tabela&&g.coluna===a.coluna).map(g=>({termo:g.termo,significado:g.significado,tabela:g.tabela,coluna:g.coluna,rev:g.rev,observado:g.observado})));return {nome:x.coluna||'Sem alias',expressao:x.expressao,descricao:projection(sql,s,q.itens[i]),estado:o.estado,origens:o.origens||[],termos:terms,nota:state[o.estado]||'Origem a revisar'};});
  const scopes=[],seen=new Set();function visit(x,kind){if(!x||seen.has(x.ini))return;seen.add(x.ini);const info=complex.scopes.find(z=>z.sql===raw(sql,s.slice(x.ini,x.fim))); // exact match if no set tail
   const f=x.fontes.map(a=>({tipo:a.tipoJuncao,tabela:a.sub?'Subconsulta '+(a.alias||''):a.nomeCompleto||a.tabela,alias:a.alias||'',explicacao:join[a.tipoJuncao]||'Junção: revisar semântica do dialeto',on:a.on?condition(sql,s.slice(...a.on)):null}));
   const clauses=[];for(const [k,label] of [['where','WHERE'],['having','HAVING']])if(x.partes[k]){const p=x.partes[k];clauses.push({clausula:label,...condition(sql,s.slice(p.ini,p.fim))});}
   const operations=[];if(x.distinct)operations.push('DISTINCT: elimina duplicatas considerando todas as colunas projetadas.');if(x.partes.groupBy)operations.push('GROUP BY: forma grupos por '+x.partes.groupBy.itens.map(i=>i.texto).join(', ')+'.');if(x.partes.having)operations.push('HAVING: filtra grupos, não equivale ao WHERE.');if(x.itens.some(i=>i.agregado))operations.push('Agregações: calculam valores sobre linhas ou grupos; MAX/MIN não identificam necessariamente uma linha única.');if(x.itens.some(i=>i.janela))operations.push('Funções de janela: calculam sobre partições sem reduzir por si só o número de linhas; revisar ordenação e frame.');if(x.partes.orderBy)operations.push('ORDER BY: ordena por '+x.partes.orderBy.itens.map(i=>i.texto).join(', ')+'.');if(x.top||x.limite||x.partes.limit||x.partes.fetch||x.partes.offset)operations.push('Limitação/paginação de linhas: confira a ordenação e os empates.');for(const u of x.uniao)operations.push(u.tipo+': operação entre resultados; confira a equivalência de tipos e a política de duplicatas.');
   scopes.push({kind,sql:raw(sql,s.slice(x.ini,x.fim)),fontes:f,filtros:clauses,operacoes:operations,projecoes:x.itens.map(i=>projection(sql,s,i)),externas:info?.externas||[]});
   for(const c of x.ctes)visit(c.q,'CTE '+c.nome);for(const a of x.fontes)if(a.sub)visit(a.sub,'Subconsulta '+a.alias);for(const a of x.subconsultas)visit(a,'Subconsulta de expressão');for(const u of x.uniao)visit(u.q,'Ramo '+u.tipo);
  }visit(q,'Principal');
  // Dependencies use the dedicated scope engine, including correlated aliases.
  const technical=[sentence('Escopos',complex.scopes.map(z=>z.id+' — '+z.kind+(z.name?' '+z.name:'')+(z.externas.length?' — depende de '+z.externas.join(', '):'')).join('\n'))];
  for(const z of scopes){technical.push(sentence(z.kind+' — fontes',z.fontes.map(f=>f.tipo+' '+f.tabela+(f.alias?' ('+f.alias+')':'')+': '+f.explicacao+(f.on?' ON '+f.on.frase:'')).join('\n')||'Sem fonte reconhecida.'));for(const f of z.filtros)technical.push(sentence(z.kind+' — '+f.clausula,f.frase));if(z.operacoes.length)technical.push(sentence(z.kind+' — operações',z.operacoes.join('\n')));technical.push(sentence(z.kind+' — projeções',z.projecoes.join('\n')));}
  const functional=projections.map(p=>sentence(p.nome,p.descricao+'\n'+p.nota+' — '+(p.origens.map(a=>a.tabela+'.'+a.coluna+' via '+a.caminho.join(' → ')).join('; ')||p.expressao)+(p.termos.length?'\nGlossário declarado: '+p.termos.map(t=>t.termo+' — '+t.significado+' ('+t.tabela+'.'+t.coluna+', revisão '+t.rev+', '+t.observado+')').join('; '):'\nSem significado confirmado no contexto.')));
  for(const b of business.observacoes)functional.push(sentence('Classificação '+b.saida,`${b.referencia} NULL → ${b.nulo}; não NULL → ${b.nao_nulo}. ${b.alerta}\nContrato: ${b.estado}.`+(b.regra?' Significado declarado: '+b.regra.significado+' (revisão '+b.regra.rev+', '+b.regra.observado+').':'')));
  for(const b of business.ignoradas)functional.push(sentence('Regra não interpretada',b.saida+': '+b.motivo));
  const simpleView=[sentence('O que faz','Consulta informações de '+(scopes[0].fontes.map(f=>f.tabela).join(', ')||'expressões SQL')+'. Apresenta '+q.itens.length+' expressão(ões) de saída'+(q.itens.some(i=>i.estrela)?' (curingas podem expandir em várias colunas)':'')+'.'),sentence('Quais registros aparecem',q.partes.where?'Só permanecem registros cujo filtro completo é verdadeiro. NULL representa ausência de valor, não necessariamente texto vazio.':'Não há WHERE no escopo principal; junções e outras operações ainda podem restringir as linhas.'),...projections.map(p=>sentence(p.nome,p.descricao+(p.termos.length?' Termos declarados: '+p.termos.map(t=>t.termo).join(', ')+'.':''))),...business.observacoes.map(b=>sentence(b.saida,'Exibe '+b.nulo+' quando o valor avaliado é NULL, e '+b.nao_nulo+' quando não é NULL. Isso não comprova sucesso de processamento.')),sentence('O que conferir','O SQL mostra a lógica escrita, não a intenção do negócio nem o resultado real. A quantidade de linhas e o efeito das junções dependem dos dados.')];
  return {literal:[sentence('SQL original (sem alterações)',sql),...scopes.flatMap(z=>z.filtros.map(f=>sentence(z.kind+' — '+f.clausula,f.sql)))],technical,functional,simple:simpleView,risks:risk.map(r=>sentence(r.level+' — '+r.where,r.msg+' '+r.action)),projections,scopes,context:context.label||'Sem memória de cliente',limit:'Análise sintática parcial de SELECT único de leitura, sem comentários. Não executa, não valida integralmente o dialeto, não infere regras de negócio desconhecidas. Traduções parciais preservam a expressão literal; confirme no banco.'};
 }
 G.SQLTraducaoPT={explain,condition};
})(typeof window!=='undefined'?window:globalThis);
