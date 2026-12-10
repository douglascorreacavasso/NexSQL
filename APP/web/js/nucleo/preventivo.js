// Análise preventiva conservadora. Não executa nem modifica SQL.
'use strict';
(function(G){
 const U=s=>String(s||'').toUpperCase(), ALL=['T','F','U'];
 const kw=(t,s)=>t?.tipo==='chave'&&t.up===s;
 const p=(t,s)=>t?.v===s&&['pont','op'].includes(t.tipo);
 const literal=t=>t&&(['texto','numero','odbc'].includes(t.tipo)||kw(t,'NULL'));
 const col=t=>t.length===3&&G.SQLLex.ehNome(t[0])&&p(t[1],'.')&&G.SQLLex.ehNome(t[2]);
 const isNull=(t,a)=>t.length===1&&kw(t[0],'NULL')||!!a&&col(t)&&U(t[0].v)===U(a);
 const operands=t=>col(t)||t.length===1&&literal(t[0]);
 const combine=(a,b,op)=>[...new Set(a.flatMap(x=>b.map(y=>op==='AND'?(x==='F'||y==='F'?'F':x==='U'||y==='U'?'U':'T'):(x==='T'||y==='T'?'T':x==='U'||y==='U'?'U':'F'))))];
 function truth(tokens,alias=null,depth=0){
  if(!tokens.length||depth>40)return ALL;
  const t=tokens; if(t.some(x=>['CASE','SELECT','WITH'].some(k=>kw(x,k))))return ALL;
  let level=0,closing=-1,between=false,ors=[],ands=[];
  for(let i=0;i<t.length;i++){
   if(p(t[i],'('))level++;else if(p(t[i],')')){level--;if(level<0)return ALL;if(level===0&&closing<0)closing=i;}
   else if(level===0){if(kw(t[i],'BETWEEN'))between=true;else if(kw(t[i],'AND')){if(between)between=false;else ands.push(i);}else if(kw(t[i],'OR')){if(between)return ALL;ors.push(i);}}
  }
  if(level||between)return ALL;
  if(p(t[0],'(')&&closing===t.length-1)return truth(t.slice(1,-1),alias,depth+1);
  for(const [points,op] of [[ors,'OR'],[ands,'AND']])if(points.length){let start=0,v=[op==='AND'?'T':'F'];for(const end of [...points,t.length]){if(end===start)return ALL;v=combine(v,truth(t.slice(start,end),alias,depth+1),op);start=end+1;}return v;}
  if(kw(t[0],'NOT'))return truth(t.slice(1),alias,depth+1).map(x=>x==='T'?'F':x==='F'?'T':'U');
  const i=t.findIndex(x=>kw(x,'IS'));if(i>0&&kw(t[t.length-1],'NULL')&&(t.length===i+2||t.length===i+3&&kw(t[i+1],'NOT'))){const a=t.slice(0,i);if(operands(a)){const v=isNull(a,alias)?['T']:a.length===1&&literal(a[0])?['F']:['T','F'];return t.length===i+3?v.map(x=>x==='T'?'F':'T'):v;}}
  const j=t.findIndex(x=>x.tipo==='op'&&['=','<>','!=','>','>=','<','<='].includes(x.v));if(j>0){const a=t.slice(0,j),b=t.slice(j+1);if(operands(a)&&operands(b)){if(isNull(a,alias)||isNull(b,alias))return ['U'];if(a.length===1&&b.length===1&&a[0].tipo==='numero'&&b[0].tipo==='numero'&&/^\d{1,12}$/.test(a[0].v)&&/^\d{1,12}$/.test(b[0].v)){const x=Number(a[0].v),y=Number(b[0].v),o=t[j].v;return [({'=':x===y,'<>':x!==y,'!=':x!==y,'>':x>y,'>=':x>=y,'<':x<y,'<=':x<=y})[o]?'T':'F'];}}}
  const k=t.findIndex(x=>kw(x,'BETWEEN'));if(k>0){const a=t.slice(0,k),j=t.findIndex((x,i)=>i>k&&kw(x,'AND'));if(j>k&&operands(a)&&operands(t.slice(k+1,j))&&operands(t.slice(j+1))&&isNull(a,alias))return ['U'];}
  return ALL;
 }
 function analyze(sql,{edges=[],data=null}={}){
  if(typeof sql!=='string'||!sql.trim()||sql.length>100000)throw Error('Informe um SELECT de até 100 mil caracteres.');
  const e=G.SQLEstrutura.analisar(sql),s=e.sig,q=e.comandos[0]?.consulta,risks=[];const add=(code,level,where,msg,action)=>risks.push({code,level,where,msg,action});
  if(e.comandos.length!==1||!q||q.invalida||s.some(t=>t.tipo==='chave'&&/^(INSERT|UPDATE|DELETE|MERGE|DROP|CREATE|ALTER|TRUNCATE|EXEC|EXECUTE|INTO|CALL|GRANT|REVOKE)$/.test(t.up))){add('escopo','limite','SQL','Não é um SELECT único reconhecido de leitura.','Revise o comando manualmente.');return {risks,eligible:false};}
  const raw=(part)=>s.slice(part.ini,part.fim),walk=(sub,scope,depth=0)=>{
   if(depth>20)return;const w=sub.partes.where,ts=w?raw(w):[];
   if(w){const v=truth(ts);if(!v.includes('T'))add('where_sem_verdade','alto',scope,'O WHERE não pode resultar TRUE no subconjunto analisado.','Revise constantes, comparações com NULL e parâmetros.');else if(v.length===1)add('where_constante','revisar',scope,'O WHERE é sempre TRUE para os valores analisados.','Confirme se o filtro opcional está desativado intencionalmente.');}
   for(const f of sub.fontes){const a=f.alias||f.tabela; if(f.tipoJuncao==='LEFT'&&w&&a){const v=truth(ts,a);if(!v.includes('T'))add('left_rejeitado','alto',scope+' / '+a,'O WHERE rejeita a extensão nula deste LEFT JOIN no subconjunto analisado.','Confira se registros sem par devem permanecer. Compare o resultado com o filtro no ON, sem substituir automaticamente.');else if(w.refs?.some(r=>U(r.qual)===U(a)))add('left_filtro','revisar',scope+' / '+a,'WHERE referencia o lado opcional; não foi demonstrada eliminação de todas as linhas sem par.','Revise OR, IS NULL e parâmetros; teste ausência de correspondência.');}
    if(f.tipoJuncao==='CROSS'||f.tipoJuncao==='NATURAL'||f.tipoJuncao!=='FROM'&&!f.onTexto&&!f.using)add('join_amplo','alto',scope+' / '+a,'Junção sem ON explícito ou com critério implícito.','Verifique produto cartesiano e chaves de negócio.');
    if(['INNER','LEFT','RIGHT','FULL'].includes(f.tipoJuncao)&&f.onTexto)add('join_multiplicidade','revisar',scope+' / '+a,'A condição de junção não garante unicidade do lado correspondente.','Use perfil bilateral de cardinalidade; reproduza filtros e vigências quando necessário.');
   }
   if(sub.virgulaJoin)add('join_virgula','revisar',scope,'Fontes separadas por vírgula podem produzir produto cartesiano.','Confira se há predicados de ligação suficientes.');
   if(sub.itens.some(i=>i.estrela))add('curinga','revisar',scope,'Projeção com curinga depende do esquema e pode aumentar volume.','Confirme colunas necessárias e estabilidade do contrato de saída.');
   if(sub.itens.some(i=>i.temCase&&/\bIS\s+NULL\b/i.test(i.texto))&&sub.fontes.some(f=>f.tipoJuncao==='LEFT'))add('case_nulo','revisar',scope,'CASE com IS NULL e LEFT JOIN: ausência de par e atributo nulo podem receber a mesma classificação.','Confirme a regra funcional com uma chave não nula do lado direito.');
   const seen=new Set();for(const i of sub.itens){if(i.nomeSaida&&seen.has(U(i.nomeSaida)))add('saida_repetida','revisar',scope,'Nome de saída repetido: '+i.nomeSaida,'Use aliases distintos se a saída for usada em comparação ou subconsulta.');if(i.nomeSaida)seen.add(U(i.nomeSaida));}
   for(const child of [...(sub.ctes||[]).map(c=>c.q||c.consulta),...(sub.fontes||[]).map(f=>f.sub),...(sub.subconsultas||[]),...(sub.uniao||[]).map(u=>u.q)].filter(Boolean)){if(visited.has(child.ini))continue;visited.add(child.ini);walk(child,'Escopo '+child.ini,depth+1);}
  };const visited=new Set([q.ini]);walk(q,'Principal');
  for(let i=0;i<s.length;i++){const t=s[i];if(['MAX','MIN'].includes(t.up)&&t.tipo!=='texto'&&p(s[i+1],'('))add('extremo_empate','revisar','Token '+(i+1),t.up+' identifica um valor extremo, não uma linha única.','Investigue empates e se o filtro da fonte externa coincide com o da agregação.');if(kw(t,'BETWEEN'))add('between','revisar','Token '+(i+1),'BETWEEN inclui os dois limites; data final sem horário pode excluir o restante do dia.','Confirme tipo DATE/TIMESTAMP e convenção de vigência; não altere o período automaticamente.');if(t.tipo==='op'&&['=','<>','!='].includes(t.v)&&kw(s[i+1],'NULL'))add('comparacao_null','revisar','Token '+(i+1),'Comparação direta com NULL resulta UNKNOWN; o grupo OR pode neutralizá-la.','Avalie a lógica completa antes de trocar por IS NULL.');if(literal(t)&&kw(s[i+1],'IS')&&kw(s[i+2],'NULL')&&kw(s[i+3],'OR'))add('param_opcional','info','Token '+(i+1),'Teste constante de NULL seguido de OR; possível parâmetro opcional substituído.','Confirme os parâmetros da execução atual.');if(kw(t,'LIKE')&&s[i+1]?.tipo==='texto'&&/^['"]%/.test(s[i+1].v))add('like_prefixo','revisar','Token '+(i+1),'LIKE com curinga inicial pode limitar o uso de índices convencionais.','Confira plano de execução e seletividade; não é diagnóstico de lentidão.');}
  // Exact physical relation and column pairs only; no inference from similarly named schemas.
  const key=ps=>JSON.stringify(ps.map(x=>JSON.stringify(x)).sort());
  for(const r of G.SQLLinhagem.analisar(e).relacoes){const direct=edges.find(x=>x.a===r.esquerda&&x.b===r.direita&&key(x.pares||[])===key(r.pares)),rev=edges.find(x=>x.b===r.esquerda&&x.a===r.direita&&key((x.pares||[]).map(p=>[p[1],p[0]]))===key(r.pares)),edge=direct||rev;if(!edge)continue;
   const hist=(edge.perfis||[]).filter(h=>data&&/^\d{4}-\d{2}-\d{2}$/.test(h.data)&&h.data<=data).sort((a,b)=>b.data.localeCompare(a.data)||String(b.recebido||'').localeCompare(String(a.recebido||'')));if(!hist.length)continue;const latest=hist[0],f=latest.perfil,left=direct?f.a:f.b,right=direct?f.b:f.a;if(!left||!right)continue;
   const location=r.esquerda+' → '+r.direita;const desc=`Perfil histórico de ${latest.data} (fontes físicas inteiras), máximo casado A=${left.MAX_CASADO}, B=${right.MAX_CASADO}.`;
   if(right.MAX_CASADO>1||(['RIGHT','FULL'].includes(r.juncao)&&left.MAX_CASADO>1))add('historico_multiplicidade','alto',location,desc+' Há indício histórico de multiplicação.','Revalide na população e vigência atuais; não é prova deste SELECT.');else add('historico_perfil','info',location,desc+' Não garante unicidade na fotografia atual.','Reexecute o perfil se necessário.');
   if(r.juncao==='INNER'&&left.TOTAL>left.LINHAS_CASADAS)add('historico_sem_par','revisar',location,desc+' Existiam linhas à esquerda sem par.','Investigue perdas na população atual.');
  }
  return {eligible:true,risks,limit:'Análise estática conservadora, não valida sintaxe integral, custo, índices, metadados ou resultados. Histórico não comprova causa atual. Nenhuma consulta executada ou alterada.'};
 }
 G.SQLPreventivo={analyze,truth};
})(typeof window!=='undefined'?window:globalThis);
