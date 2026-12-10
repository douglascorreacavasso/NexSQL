// Planejador determinístico: propostas de leitura, não execução automática.
'use strict';
(function(G){
 const E=G.SQLEstrutura,F=G.SQLFormatador,L=G.SQLLex;
 const ident=s=>typeof s==='string'&&/^[A-Za-z_][A-Za-z0-9_$]*$/.test(s);
 const upper=s=>String(s||'').toUpperCase();
 const modos=['Duplicidades','Registros ausentes','Relacionamentos','Divergências','Valores nulos','Temporal','Regra de negócio','Performance','Engenharia reversa','Rastreabilidade','Evolução de SELECT','Livre'];
 function analisar(input,chave,modo='Duplicidades'){
  const prep=F.prepararSelect(input.trim()),sql=prep.sql,est=E.analisar(sql),sig=est.sig;
  const avisos=[],testes=[],origens=[],fontes=[],relacoes=[];const add=(tipo,msg)=>avisos.push({tipo,msg});
  if(prep.completado)add('sintaxe','SELECT inicial inferido; confira antes de executar.');
  const q=est.comandos.length===1&&est.comandos[0].consulta;
  if(!q||q.invalida)return {sql,avisos:[...avisos,{tipo:'limite',msg:'Cole um SELECT único e reconhecível.'}],testes,origens,fontes,relacoes};
  const raw=(a,b)=>a<b?sql.slice(sig[a].ini,sig[b-1].fim):'';
  const linhagem=G.SQLLinhagem.analisar(est);
  fontes.push(...linhagem.fontes);relacoes.push(...linhagem.relacoes);
  for(const i of q.itens)origens.push({coluna:i.nomeSaida||i.texto,refs:i.refs.map(r=>`${r.qual||'? '}.${r.col}`)});
  const ts=sig.map(t=>t.up), islit=t=>t&&['texto','numero','odbc'].includes(t.tipo)||t&&t.up==='NULL';
  for(let i=0;i<sig.length-3;i++){
   const t=sig[i];if(islit(t)&&ts[i+1]==='IS'&&ts[i+2]==='NULL'){
    const v=t.up==='NULL'; add('lógica',`${t.v} IS NULL = ${v?'VERDADEIRO':'FALSO'} nesta execução.${ts[i+3]==='OR'?(v?' O grupo OR é verdadeiro se este for um termo completo.':' O outro termo determina o OR. Pode ser parâmetro opcional.'):''}`);
   }
   if(ts[i]==='MAX'||ts[i]==='MIN')add('agregação',`${ts[i]} retorna um valor extremo, não garante registro único. Verifique empates e o alcance do filtro temporal.`);
   if(ts[i]==='BETWEEN')add('temporal','BETWEEN inclui os limites. Confira horário final, vigência e filtros em cada escopo.');
   if(sig[i].v==='='&&ts[i+1]==='NULL')add('lógica','Comparação = NULL resulta UNKNOWN em SQL padrão; avalie o grupo completo, inclusive filtros opcionais, antes de corrigir.');
  }
  if(q.fontes.some(f=>f.tipoJuncao==='LEFT')){
   add('cardinalidade','LEFT JOIN preserva linhas sem par na junção, mas filtros no WHERE podem eliminá-las.');
   if(q.itens.some(i=>i.temCase&&/IS\s+NULL/i.test(i.texto)))add('negócio','CASE com IS NULL pode confundir ausência de par com registro existente cujo atributo é nulo. Confira usando chave não nula do lado direito.');
  }
  if(q.itens.some(i=>i.agregado))add('grão','Agregações podem mudar a granularidade; confirme a chave de negócio.');
  const safe=est.comandos.length===1&&sig[0].up==='SELECT'&&!sig.some(t=>['INTO','UPDATE','DELETE','INSERT','DROP','ALTER','CREATE','EXEC','EXECUTE','CALL','TRUNCATE','FOR','OPTION'].includes(t.up))&&!q.uniao.length&&!q.ctes.length;
  const key=q.itens.find(i=>upper(i.nomeSaida)===upper(chave)&&i.simples&&!i.estrela&&i.refs.length===1&&i.refs[0].qual);
  const format=s=>F.formatar(s,{estilo:'alinhado'});
  function test(id,titulo,sql,exp,kind='duplicados',parent=null){testes.push({id,titulo,sql:format(sql),exp,kind,parent});}
  if(safe&&key&&ident(chave)&&q.fontes.length){
   const ref=key.refs[0],kexpr=raw(key.ini,key.fimExpr), from=q.partes.from, where=q.partes.where;
   const equivalentes=new Set([upper(ref.qual+'.'+ref.col)]), pares=q.fontes.slice(1).map(f=>(f.onTexto||'').match(/^(\w+\.\w+)\s*=\s*(\w+\.\w+)$/)).filter(Boolean);
   for(let n=0;n<pares.length;n++)for(const m of pares){if(equivalentes.has(upper(m[1])))equivalentes.add(upper(m[2]));if(equivalentes.has(upper(m[2])))equivalentes.add(upper(m[1]));}
   if(!q.itens.some(i=>i.agregado||i.janela)&&!q.partes.group&&!q.partes.having&&!sig.some(t=>['TOP','LIMIT','OFFSET','DISTINCT'].includes(t.up))){
    // The final test reproduces the original row population, excluding only ordering.
    const body=raw(from.pos,where?where.fim:from.fim);
    test('final','Recontar por chave no resultado original',`SELECT ${kexpr} AS CHAVE, COUNT(*) AS QUANTIDADE ${body} GROUP BY ${kexpr} HAVING COUNT(*) > 1`,'Resultado de referência por chave; confira os mesmos parâmetros e momento.');
   }
   // Source-side probes: preserve the full derived table, not just its base table.
   for(let j=0;j<q.fontes.length;j++){
    const f=q.fontes[j],alias=f.alias||f.tabela;if(!ident(alias))continue;
    const refs=j?f.onRefs||[]:q.fontes.slice(1).flatMap(g=>g.onRefs||[]);
    const cols=[...new Set(refs.filter(r=>upper(r.qual)===upper(alias)&&ident(r.col)).map(r=>r.col))];
    // Single equality only: composite or non-equality joins require a custom probe.
    if(j&&(!f.onTexto||!/^\w+\.\w+\s*=\s*\w+\.\w+$/.test(f.onTexto)))continue;
    if(!cols.length&&upper(ref.qual)===upper(alias)&&ident(ref.col))cols.push(ref.col);
    if(cols.length!==1)continue;
    const expr=`${alias}.${cols[0]}`,src=raw(f.ini,f.fim);
    if(!src||f.dicas&&f.dicas.length)continue;
    test('fonte'+j,`Multiplicidade da fonte ${alias}`,`SELECT ${expr} AS CHAVE, COUNT(*) AS QUANTIDADE FROM ${src} GROUP BY ${expr} HAVING COUNT(*) > 1`,'Triagem da fonte isolada, sem filtros externos; cruzar com a população original. Não comprova causa.');
    testes[testes.length-1].comparavel=equivalentes.has(upper(expr));
    if(f.sub&&f.sub.itens.some(i=>i.estrela)&&f.sub.fontes.length===1){
     const sub=f.sub,ap=sub.fontes[0].alias||sub.fontes[0].tabela, w=sub.partes.where?.texto||'';
     const match=w.match(/^(\w+)\.(\w+)\s*=\s*\(SELECT (?:MAX|MIN)\(/i);
     if(match&&upper(match[1])===upper(ap)&&ident(match[2])){
      const ord=`${alias}.${match[2]}`;
      test('empate'+j,`Empates na ordem extrema de ${alias}`,`SELECT ${expr} AS CHAVE, ${ord} AS ORDEM_EXTREMA, COUNT(*) AS QUANTIDADE FROM ${src} GROUP BY ${expr}, ${ord} HAVING COUNT(*) > 1`,'Empate entre candidatos da subconsulta antes do WHERE externo. Não comprova o impacto final.');
     }
    }
   }
   if(modo==='Valores nulos'||modo==='Registros ausentes'||modo==='Regra de negócio'){
    for(const f of q.fontes.filter(f=>f.tipoJuncao==='LEFT')){
     const alias=f.alias||f.tabela;const refs=(f.onRefs||[]).filter(r=>upper(r.qual)===upper(alias)&&ident(r.col));
     if(refs.length!==1||!/^\w+\.\w+\s*=\s*\w+\.\w+$/.test(f.onTexto||''))continue;
     test('ausente'+alias,`Pares ausentes em ${alias}`,`SELECT ${kexpr} AS CHAVE, COUNT(*) AS QUANTIDADE ${raw(from.pos,from.fim)} WHERE ${alias}.${refs[0].col} IS NULL GROUP BY ${kexpr}`,'População antes dos filtros externos; verifica ausência de correspondência, não ausência do atributo.','contagem');
    }
   }
  }
  if(!testes.length)add('limite','Não há receita automática segura para esta estrutura/chave. Crie um teste manual e registre o resultado.');
  const guias={ 'Divergências':'Compare duas consultas com a mesma chave, filtros e fotografia temporal.', 'Performance':'Cole plano de execução real; não crie índices sem verificar custos e carga.', 'Engenharia reversa':'Obtenha DDL, chaves e relacionamentos declarados; nomes não são prova.', 'Relacionamentos':'Verifique unicidade, nulos e cobertura dos dois lados.', 'Temporal':'Compare vigências sobrepostas, datas de início/fim e registros atuais.', 'Rastreabilidade':'Siga os aliases por escopo e valide cada origem.', 'Evolução de SELECT':'Compare granularidade e resultado antes/depois de acrescentar JOIN.', 'Livre':'Defina hipótese e evidência esperada; adicione testes manuais.'};
  if(guias[modo])add('estratégia',guias[modo]);
  return {sql,avisos,testes,origens,fontes,relacoes,linhagem:{saidas:linhagem.saidas,escopos:linhagem.escopos}};
 }
 async function resumir(txt,chave){
  if(!txt.trim())throw Error('Cole resultado com cabeçalho; vazio não significa zero linhas.');
  const t=await G.SQLTabela.lerTexto(txt,{cabecalho:true});if(!t.nomes.length)throw Error('Cabeçalho ausente.');
  const j=chave?t.nomes.findIndex(n=>upper(n)===upper(chave)):G.SQLInvestigar.chaveCandidata(t);
  if(chave&&j<0)throw Error('Coluna da chave não encontrada.');
  const ex=await G.SQLInvestigar.duplicadosExatos(t), d=j>=0?await G.SQLInvestigar.duplicadosPorChave(t,[j]):null;
  return {linhas:t.n,colunas:t.nomes,chave:t.nomes[j]||'',distintos:d?t.n-d.linhasExtras:null,extras:d?d.linhasExtras:null,grupos:d?d.grupos:null,exatos:ex.linhasExtras,perfis:t.nomes.map((n,i)=>{const p=G.SQLInvestigar.perfil(t,i);return {nome:n,tipo:p.tipo,distintos:p.distintos,nulos:p.nulos,vazios:p.vazios,zeros:p.zeros};})};
 }
 async function evidencia(txt,teste){
  if(!txt.trim())throw Error('Cole o cabeçalho mesmo quando retornar zero linhas.');
  if(teste.kind==='coop_contagem')return G.SQLCooperacao.countEvidence(txt);
  if(teste.kind==='temporal')return G.SQLTemporal.evidence(txt,teste);
  if(teste.kind==='cardinalidade')return G.SQLCardinalidade.evidencia(txt);
  const t=await G.SQLTabela.lerTexto(txt,{cabecalho:true});
  if(t.avisos.some(a=>/colun|largura/i.test(a)))throw Error('Confira o formato das linhas: '+t.avisos.join('; '));
  if(['grafo_contagem','grafo_duplicados'].includes(teste.kind)){
   const j=t.nomes.findIndex(n=>upper(n)==='QUANTIDADE');if(j<0)throw Error('Esperado cabeçalho QUANTIDADE.');
   if(teste.kind==='grafo_contagem'&&(t.n!==1||t.nomes.length!==1))throw Error('Esperada uma única linha com QUANTIDADE.');
   let total=0,max=0;for(let i=0;i<t.n;i++){const raw=t.linha(i)[j].trim(),v=Number(raw);if(!/^\d+$/.test(raw)||!Number.isSafeInteger(v)||v<(teste.kind==='grafo_duplicados'?2:0)||!Number.isSafeInteger(total+v))throw Error('Contagem inválida.');total+=v;max=Math.max(max,v);}
   return {status:'recebido',linhas:t.n,quantidade:total,max,colunas:t.nomes};
  }
  if(teste.kind==='manual')return {status:'recebido',linhas:t.n,colunas:t.nomes};
  const j=t.nomes.findIndex(n=>upper(n)==='QUANTIDADE'),k=t.nomes.findIndex(n=>upper(n)==='CHAVE');
  if(j<0||k<0)throw Error('Esperado cabeçalho CHAVE e QUANTIDADE.');
  let max=0,excedentes=0;const keys=new Set();for(let i=0;i<t.n;i++){const row=t.linha(i),raw=row[j].trim(),v=Number(raw);if(!/^\d+$/.test(raw)||!Number.isSafeInteger(v)||v<(teste.kind==='duplicados'?2:1)||!Number.isSafeInteger(excedentes+v-1))throw Error('Contagem inválida para este teste.');max=Math.max(max,v);excedentes+=v-1;if(teste.kind==='duplicados'&&!teste.id?.startsWith('empate')){if(keys.has(row[k]))throw Error('Chave repetida no resultado agrupado; revise a exportação.');keys.add(row[k]);}}
  return {status:t.n?'indício':'sem indício',linhas:t.n,max,excedentes,colunas:t.nomes};
 }
 // Compare exact textual values and multisets, not row order or guessed numeric types.
 async function comparar(antes,agora,chaves){
  const keys=Array.isArray(chaves)?chaves: String(chaves||'').split(',').map(x=>x.trim()).filter(Boolean);
  if(!keys.length||new Set(keys.map(upper)).size!==keys.length)throw Error('Informe uma ou mais colunas-chave distintas.');
  if(!antes.trim()||!agora.trim())throw Error('Cole as duas fotografias com cabeçalho.');
  const [a,b]=await Promise.all([antes,agora].map(x=>G.SQLTabela.lerTexto(x,{cabecalho:true})));
  for(const t of [a,b])if(t.avisos.length||t.nomes.some(x=>!x)||new Set(t.nomes.map(upper)).size!==t.nomes.length)throw Error('Cabeçalhos vazios/repetidos ou linhas irregulares: corrija a exportação.');
  const an=a.nomes.map(upper),bn=b.nomes.map(upper), added=b.nomes.filter(x=>!an.includes(upper(x))), removed=a.nomes.filter(x=>!bn.includes(upper(x)));
  const ia=keys.map(k=>an.indexOf(upper(k))),ib=keys.map(k=>bn.indexOf(upper(k)));
  if([...ia,...ib].some(i=>i<0))throw Error('A chave precisa existir nas duas fotografias.');
  const sameSchema=!added.length&&!removed.length, order=an.map(x=>bn.indexOf(x));
  function group(t,ix,cols){const m=new Map();let invalid=0;
   for(let i=0;i<t.n;i++){const row=t.linha(i),key=ix.map(j=>row[j]);if(key.some(v=>v.trim()===''||upper(v.trim())==='NULL')){invalid++;continue;}
    const k=JSON.stringify(key), g=m.get(k)||{n:0,rows:new Map()};g.n++;if(sameSchema){const sig=JSON.stringify(cols.map(j=>row[j]));g.rows.set(sig,(g.rows.get(sig)||0)+1);}m.set(k,g);
   }return {m,invalid};}
  const x=group(a,ia,an.map((_,i)=>i)),y=group(b,ib,order);
  const out={chaves:keys,linhasAntes:a.n,linhasAgora:b.n,adicionadas:0,removidas:0,comuns:0,alteradas:sameSchema?0:null,iguais:sameSchema?0:null,multiplicidadeAlterada:0,linhasAdicionadas:sameSchema?0:null,linhasRemovidas:sameSchema?0:null,chavesInvalidasAntes:x.invalid,chavesInvalidasAgora:y.invalid,colunasAdicionadas:added,colunasRemovidas:removed,detalhes:sameSchema?'Comparação exata de texto por chave e multiconjunto.':'Estrutura diferente: apenas presença e quantidade por chave são comparáveis.'};
  for(const [k,g] of x.m){const h=y.m.get(k);if(!h){out.removidas++;if(sameSchema)out.linhasRemovidas+=g.n;continue;}out.comuns++;if(g.n!==h.n)out.multiplicidadeAlterada++;if(sameSchema){let del=0,ins=0;for(const [v,n] of g.rows)del+=Math.max(0,n-(h.rows.get(v)||0));for(const [v,n] of h.rows)ins+=Math.max(0,n-(g.rows.get(v)||0));out.linhasRemovidas+=del;out.linhasAdicionadas+=ins;if(del||ins)out.alteradas++;else out.iguais++;}}
  for(const [k,h] of y.m)if(!x.m.has(k)){out.adicionadas++;if(sameSchema)out.linhasAdicionadas+=h.n;}
  return out;
 }
 // Derived tests cannot remain valid after a prerequisite is replaced.
 function atualizarEvidencia(plano,evidencias,id,ev){
  const invalid=new Set([id]);let changed=true;while(changed){changed=false;for(const t of plano.testes)if(!invalid.has(t.id)&&(invalid.has(t.parent)||(t.depends||[]).some(x=>invalid.has(x))||(invalid.has('final')&&t.id.startsWith('cruza_')))){invalid.add(t.id);changed=true;}}
  plano.testes=plano.testes.filter(t=>t.id===id||!invalid.has(t.id));
  return [...evidencias.filter(e=>!invalid.has(e.id)),{id,...ev}];
 }
 function proximo(plano,evidencias){
  const feitos=new Map(evidencias.map(e=>[e.id,e]));
  const base=plano.testes.find(t=>t.id==='final');
  if(base&&feitos.get('final')?.status==='indício')for(const t of plano.testes.slice()){
   if(!t.comparavel||feitos.get(t.id)?.status!=='indício'||plano.testes.some(x=>x.id==='cruza_'+t.id))continue;
   plano.testes.push({id:'cruza_'+t.id,parent:t.id,depends:['final',t.id],titulo:'Cruzar duplicidades: '+t.titulo,kind:'duplicados',exp:'Coincidência de chaves pela cadeia de igualdades. Não comprova multiplicação efetiva; confira os filtros e as linhas reais.',sql:F.formatar(`SELECT R.CHAVE AS CHAVE, R.QUANTIDADE AS QUANTIDADE, S.QUANTIDADE AS QTD_FONTE FROM (${base.sql}) R INNER JOIN (${t.sql}) S ON R.CHAVE = S.CHAVE`,{estilo:'alinhado'})});
  }
const pend=plano.testes.filter(t=>!feitos.has(t.id)||feitos.get(t.id).status==='erro');
  const positivos=evidencias.filter(e=>e.status==='indício');
  const perfis=evidencias.filter(e=>e.cardinalidade);const risco=perfis.some(e=>e.cardinalidade.extrasA>0||e.cardinalidade.extrasB>0);
  if(evidencias.some(e=>e.status==='erro'))return {texto:'Há erro de execução registrado. Confira dialeto, nome da tabela, permissões e parâmetros; ajuste a consulta ou adicione um ramo manual antes de tentar novamente.',id:evidencias.find(e=>e.status==='erro').id};
  if(pend.length)return {texto:`${pend.length} teste(s) pendente(s). ${positivos.length} com indícios; ainda não conclua causalidade.`,id:pend[0].id};
  if(evidencias.some(e=>e.temporal&&e.status==='indício'))return {texto:'Perfil temporal com indícios. Confira a convenção de vigência, chaves e população; compare com os filtros e a ordem extrema do SELECT original. Não comprova erro funcional.',id:null};
  if(risco)return {texto:'Perfil bilateral indica multiplicação em pelo menos uma direção na fonte inteira. Compare o JOIN e os filtros da consulta original antes de atribuir causalidade.',id:null};
  return {texto:positivos.length?'Cruze as chaves positivas com as duplicadas do resultado original; confirme os filtros e o grão. Adicione teste manual de cruzamento antes de concluir.':'Sem indício nesses testes. Investigue filtros, combinações, chaves compostas, períodos ou nova fotografia. Não equivale a provar ausência de problema.',id:null};
 }
 G.SQLInvestigacao={analisar,resumir,evidencia,proximo,comparar,atualizarEvidencia,modos};
})(typeof window!=='undefined'?window:globalThis);
