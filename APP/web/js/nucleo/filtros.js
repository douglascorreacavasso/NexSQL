// Filtros cumulativos: preserva OR, CASE, BETWEEN e subconsultas. Não executa SQL.
'use strict';
(function(G){
 const kw=(t,x)=>t?.tipo==='chave'&&t.up===x, par=(t,x)=>t?.tipo==='pont'&&t.v===x;
 const literal=t=>t&&(['numero','texto','odbc','variavel'].includes(t.tipo)||kw(t,'NULL'));
 const raw=(sql,t)=>sql.slice(t[0].ini,t[t.length-1].fim);
 function unwrap(t){while(par(t[0],'(')&&par(t.at(-1),')')){let d=0,early=false;for(let i=0;i<t.length-1;i++){if(par(t[i],'('))d++;if(par(t[i],')'))d--;if(d===0){early=true;break;}}if(early)break;t=t.slice(1,-1);}return t;}
 function split(t){let depth=0,cas=0,between=false,ands=[],ors=[];for(let i=0;i<t.length;i++){const x=t[i];if(par(x,'(')){depth++;continue;}if(par(x,')')){depth--;if(depth<0)return null;continue;}if(depth)continue;if(kw(x,'CASE')){cas++;continue;}if(kw(x,'END')&&cas){cas--;continue;}if(cas)continue;
  if(kw(x,'XOR')||['&&','||',':=','?'].includes(x.v)&&x.tipo==='op')return null;
  if(kw(x,'BETWEEN')){if(between)return null;between=true;continue;}if(kw(x,'AND')){if(between)between=false;else ands.push(i);}if(kw(x,'OR')){if(between)return null;ors.push(i);}}
  if(depth||cas||between)return null;const points=ors.length?ors:ands;let start=0,parts=[];for(const end of [...points,t.length]){if(end===start)return null;parts.push(t.slice(start,end));start=end+1;}return {op:ors.length?'OR':ands.length?'AND':'ATOM',parts};}
 function describe(sql,t){const u=unwrap(t),x=split(u),notes=[],guards=[];if(x?.op==='OR')for(const branch of x.parts){const b=unwrap(branch);if(b.length===3&&literal(b[0])&&kw(b[1],'IS')&&kw(b[2],'NULL')){const v=b[0];guards.push({expressao:v.v,estado:kw(v,'NULL')?'verdadeiro':v.tipo==='variavel'?'depende do valor informado':v.tipo==='texto'&&/^(?:N)?''$/i.test(v.v)?'depende do dialeto (string vazia)':'falso para literal não nulo'});}}
  if(guards.length)notes.push('Possível filtro opcional: teste de NULL em grupo OR. Confirme a origem dos parâmetros; não substitua os valores automaticamente.');
  if(t.some(x=>kw(x,'BETWEEN')))notes.push('BETWEEN inclui os dois limites; confirme tipo de data e horário final.');
  if(t.some(x=>x.tipo==='odbc'||x.tipo==='texto'&&/^'\d{4}-\d{2}-\d{2}(?:[ T][^']*)?'$/.test(x.v)))notes.push('Literal temporal candidato; significado de vigência não confirmado.');
  if(t.some((x,i)=>x.tipo==='op'&&['=','<>','!=','>','<','>=','<='].includes(x.v)&&(kw(t[i+1],'NULL')||kw(t[i-1],'NULL'))))notes.push('Comparação direta com NULL: UNKNOWN em lógica SQL padrão; avalie o grupo completo.');
  if(t.some(x=>kw(x,'SELECT')))notes.push('Subconsulta preservada; não são decompostos seus filtros internos.');
  return {sql:raw(sql,t),guards,notes,variaveis:[...new Set(t.filter(x=>x.tipo==='variavel').map(x=>x.v))]};}
 function analyze(sql){const {s,q}=G.SQLCausaRaiz.inspect(sql),w=q.partes.where;if(!w)return {groups:[],reason:'Sem WHERE.',split:false};const t=s.slice(w.ini,w.fim),u=unwrap(t);if(!u.length)throw Error('WHERE vazio.');const x=split(u);const unsafe=t.some(a=>a.tipo==='op'&&['?','||','&&',':='].includes(a.v)||kw(a,'XOR'));
  const parts=!unsafe&&x?.op==='AND'&&x.parts.length<=24?x.parts:[t];return {groups:parts.map(p=>describe(sql,p)),split:parts.length>1,reason:unsafe?'Operador ou parâmetro posicional ambíguo: WHERE mantido integral.':!x?'Estrutura ambígua: WHERE mantido integral.':x.op==='OR'?'OR principal: grupo indivisível para diagnóstico cumulativo.':x.parts.length>24?'Mais de 24 condições: WHERE mantido integral.':parts.length>1?'Conjunções principais separadas; OR, NOT, BETWEEN, CASE e subconsultas preservados.':'WHERE indivisível.'};}
 function plan(sql,keys){const tokens=G.SQLCausaRaiz.inspect(sql).s;if(tokens.some(t=>t.tipo==='op'&&['?',':'].includes(t.v)||t.tipo==='op'&&t.v==='$'))throw Error('Parâmetro posicional ou marcador de dialeto não suportado: materialize os parâmetros com segurança no ambiente autorizado antes de decompor.');const p=G.SQLCausaRaiz.plan(sql,keys),info=analyze(sql);p.filtros=info;p.limite+=' Filtros cumulativos em ordem textual, não física. O efeito marginal depende da ordem e não comprova causalidade. Use os mesmos parâmetros por nome e uma fotografia estável.';if(!info.split)return p;
  const {s,q}=G.SQLCausaRaiz.inspect(sql),full=p.stages.pop();
  // Usa posições do texto original, sem localizar WHERE por string (pode existir em subconsulta).
  const fromStart=s[q.partes.from.pos].ini,fromEnd=s[q.partes.from.fim-1].fim,from=sql.slice(fromStart,fromEnd),select=full.sql.slice(0,full.sql.indexOf('\n')+1),group=full.sql.slice(full.sql.lastIndexOf('\nGROUP BY '));
  for(let i=0;i<info.groups.length;i++){const f=info.groups[i],last=i===info.groups.length-1;const where=info.groups.slice(0,i+1).map(g=>'('+g.sql+')').join('\n  AND ');p.stages.push({id:'S'+p.stages.length,kind:'WHERE',alias:'Filtro '+(i+1),derivada:false,filtro:f,sql:last?full.sql:select+from+'\nWHERE '+where+group});}return p;}
 G.SQLFiltros={analyze,plan};
})(typeof window!=='undefined'?window:globalThis);
