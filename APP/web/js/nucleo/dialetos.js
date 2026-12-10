'use strict';
(function(G){
 const names={sqlserver:'SQL Server 2012+',mysql:'MySQL 8+',postgres:'PostgreSQL',oracle:'Oracle 12c+',sqlite:'SQLite',mariadb:'MariaDB'};
 const limits=new Set(['mysql','mariadb','postgres','sqlite']);
 const mysql=d=>d==='mysql'||d==='mariadb';
 const common=new Set('COUNT SUM AVG MIN MAX ABS ROUND COALESCE NULLIF LOWER UPPER REPLACE'.split(' '));
 const noncall=new Set('SELECT FROM WHERE JOIN ON AND OR NOT IN EXISTS ANY ALL SOME HAVING BY OVER PARTITION WHEN THEN ELSE CASE AS DISTINCT BETWEEN IS'.split(' '));
 const unsupported=new Set('INSERT UPDATE DELETE MERGE CREATE DROP ALTER TRUNCATE EXEC EXECUTE CALL GRANT REVOKE INTO GO DELIMITER PRAGMA ATTACH DETACH VACUUM RETURNING OUTPUT NOLOCK APPLY LATERAL ROWNUM CONNECT START MODEL QUALIFY RECURSIVE STRAIGHT_JOIN REGEXP RLIKE GLOB MATCH DIV MOD XOR INTERVAL COLLATE USING NATURAL ILIKE FOR LOCK WINDOW NULLS CAST CONVERT PIVOT UNPIVOT TABLESAMPLE OPTION MINUS EXCEPT INTERSECT UNION WITH'.split(' '));
 const words=t=>t&&['nome','chave','tipo'].includes(t.tipo);
 const integer=t=>t&&t.tipo==='numero'&&/^\d+$/.test(t.v)&&Number.isSafeInteger(Number(t.v))&&Number(t.v)<=2147483647;
 const quote=(s,d)=>d==='sqlserver'?'['+s.replace(/]/g,']]')+']':mysql(d)?'`'+s.replace(/`/g,'``')+'`':'"'+s.replace(/"/g,'""')+'"';
 function dateOK(s){if(!/^\d{4}-\d{2}-\d{2}$/.test(s)||s.startsWith('0000'))return false;const d=new Date(s+'T00:00:00Z');return !isNaN(d)&&d.toISOString().slice(0,10)===s;}
 function convert(sql,source,target){
  const issues=[], edits=[];const warn=(code,text)=>{if(!issues.some(x=>x.code===code))issues.push({level:'review',code,text});};const fail=(code,text)=>{if(!issues.some(x=>x.code===code))issues.push({level:'block',code,text});};
  const finish=()=>({source,target,sql:issues.some(x=>x.level==='block')?null:edits.slice().sort((a,b)=>b.start-a.start||b.end-a.end).reduce((s,e)=>s.slice(0,e.start)+e.text+s.slice(e.end),sql),issues,changes:edits.map(e=>({rule:e.rule,before:sql.slice(e.start,e.end),after:e.text})),status:issues.some(x=>x.level==='block')?'blocked':'review'});
  if(typeof sql!=='string')sql='';
  if(!Object.hasOwn(names,source)||!Object.hasOwn(names,target)||source===target){fail('dialect','Selecione dois dialetos distintos.');return finish();}
  if(!sql.trim()||sql.length>100000){fail('size','Informe um SELECT de até 100 mil caracteres.');return finish();}
  const raw=G.SQLLex.tokenizar(sql), t=G.SQLLex.significativos(raw);
  if(raw.some(x=>x.aberto||x.tipo==='comentario')||!t.length||t[0].up!=='SELECT'||!words(t[0])){fail('input','Somente SELECT único, sem comentários ou tokens abertos.');return finish();}
  if(t.at(-1).v===';')t.pop();
  if(t.some(x=>x.v===';')){fail('batch','Lotes de comandos não são suportados.');return finish();}
  const replace=(a,b,text,rule)=>edits.push({start:t[a].ini,end:t[b].fim,text,rule});
  const depth=[];let n=0;for(let i=0;i<t.length;i++){depth[i]=n;if(t[i].v==='(')n++;if(t[i].v===')')n--;if(n<0||n>40){fail('depth','Parênteses inválidos ou profundidade superior a 40.');return finish();}}if(n!==0){fail('depth','Parênteses desequilibrados.');return finish();}
  let topAt=t[1]?.up==='DISTINCT'||t[1]?.up==='ALL'?2:1, page=null, pageIndices=new Set();
  const mark=(a,b)=>{for(let j=a;j<=b;j++)pageIndices.add(j);};
  const pageTokens=t.map((x,i)=>words(x)&&['TOP','LIMIT','OFFSET','FETCH'].includes(x.up)?i:-1).filter(i=>i>=0);
  if(pageTokens.some(i=>depth[i]!==0)){fail('nested_page','Paginação interna exige revisão manual.');return finish();}
  if(pageTokens.length){
   let i=pageTokens[0],end=t.length-1,count,offset=0,kind;
   if(t[i].up==='TOP'&&source==='sqlserver'&&i===topAt){let j=i+1;if(t[j]?.v==='('&&integer(t[j+1])&&t[j+2]?.v===')'){count=Number(t[j+1].v);j+=2;}else if(integer(t[j]))count=Number(t[j].v);else j=-1;if(j>=0&&pageTokens.length===1&&!['PERCENT','WITH'].includes(t[j+1]?.up)){end=j;kind='top';}}
   else if(t[i].up==='LIMIT'&&limits.has(source)&&integer(t[i+1])){count=Number(t[i+1].v);if(i+1===end)kind='tail';else if(t[i+2]?.up==='OFFSET'&&integer(t[i+3])&&i+3===end){offset=Number(t[i+3].v);kind='tail';}else if(t[i+2]?.v===','&&integer(t[i+3])&&i+3===end&&(mysql(source)||source==='sqlite')){offset=count;count=Number(t[i+3].v);kind='tail';}}
   else if(['sqlserver','oracle','postgres'].includes(source)){
    let j=i;if(t[j]?.up==='OFFSET'&&integer(t[j+1])&&['ROW','ROWS'].includes(t[j+2]?.up)){offset=Number(t[j+1].v);j+=3;}
    if(t[j]?.up==='FETCH'&&['FIRST','NEXT'].includes(t[j+1]?.up)&&integer(t[j+2])&&['ROW','ROWS'].includes(t[j+3]?.up)&&t[j+4]?.up==='ONLY'&&j+4===end&&(source!=='sqlserver'||j>i)){count=Number(t[j+2].v);kind='tail';}
   }
   if(!kind||count===undefined||count<1||pageTokens.some(j=>j<i||j>end)){fail('pagination','Paginação não suportada: use limite inteiro positivo, offset não negativo e sem PERCENT/WITH TIES.');return finish();}
   if(!t.some((x,j)=>depth[j]===0&&words(x)&&x.up==='ORDER'&&t[j+1]?.up==='BY')){fail('order','Paginação requer ORDER BY explícito; confirme também que a ordenação é única.');return finish();}
   page={count,offset};mark(i,end);replace(i,end,'','pagination-source');
   if(target==='sqlserver'&&!offset){const pos=t[topAt].ini;edits.push({start:pos,end:pos,text:`TOP (${count}) `,rule:'pagination-target'});}
   else{const pos=t.at(-1).fim;const tail=limits.has(target)?` LIMIT ${count}${offset?' OFFSET '+offset:''}`:target==='oracle'?`${offset?' OFFSET '+offset+' ROWS':''} FETCH FIRST ${count} ROWS ONLY`:` OFFSET ${offset} ROWS FETCH NEXT ${count} ROWS ONLY`;edits.push({start:pos,end:pos,text:tail,rule:'pagination-target'});}
   warn('order','Confira chave de ordenação única, empates, NULL e collation; a mesma página não está garantida.');
  }
  const clauses=new Map();
  if(mysql(target)&&t.some(x=>words(x)&&x.up==='FULL'))fail('full-join','FULL JOIN não é suportado diretamente no perfil MySQL/MariaDB.');
  if(target==='oracle'&&!t.some((x,i)=>depth[i]===0&&words(x)&&x.up==='FROM'))fail('oracle-from','Perfil Oracle 12c exige FROM; SELECT de constantes precisa de adaptação explícita.');
  if(t.some(x=>words(x)&&['TRUE','FALSE'].includes(x.up))&&[source,target].some(d=>['oracle','sqlserver'].includes(d)))fail('boolean','Literais booleanos exigem adaptação conforme o tipo e versão do banco.');
  for(let i=0;i<t.length;i++){
   const x=t[i],u=x.up,prev=t[i-1],next=t[i+1];if(pageIndices.has(i))continue;
   // Conservative subset: IS [NOT] NULL only; other predicates vary by engine.
   if(words(x)&&u==='IS'&&!(next?.up==='NULL'||next?.up==='NOT'&&t[i+2]?.up==='NULL'))fail('is-predicate','Somente IS NULL / IS NOT NULL portáveis neste perfil.');
   if(x.v==='='&&next?.v==='=')fail('double-equal','Operador == não é portável.');
   if((x.tipo==='nome'&&/^\d/.test(x.v))||(x.tipo==='numero'&&!/^(?:\d+(?:\.\d*)?|\.\d+)(?:[eE][+-]?\d+)?$/.test(x.v)))fail('numeric-literal','Literal numérico ou identificador iniciado por dígito exige revisão.');
   if(words(x)&&unsupported.has(u)){fail('unsupported-'+u,`${u}: construção não convertida automaticamente.`);continue;}
   if(words(x)&&u==='SELECT'){if(i>0&&depth[i]===0)fail('batch','Mais de um SELECT principal não suportado.');clauses.set(depth[i],'select');}
   if(words(x)&&['FROM','JOIN','WHERE','ON','GROUP','HAVING','ORDER'].includes(u))clauses.set(depth[i],u);
   if(target==='oracle'&&words(x)&&u==='AS'&&clauses.get(depth[i])!=='select')fail('oracle-alias','AS fora da projeção requer revisão de aliases de tabela no Oracle.');
   if(x.tipo==='variavel'||['?','$',':','::',':=','||','&&','<=>','->','->>','%','!','~','&','|','^','\\','{','}','#'].includes(x.v)||x.v.startsWith('#'))fail('operator','Variável, operador ou literal específico de dialeto: revisão manual.');
   if(x.v==='/'||x.v==='+')warn('arithmetic','Confira divisão inteira, coerção numérica e possível concatenação por +.');
   if(x.tipo==='nomeq'||x.tipo==='aspas'){
    if((x.delim==='['&&source!=='sqlserver'&&source!=='sqlite')||(x.delim==='`'&&!mysql(source)&&source!=='sqlite')||(x.delim==='"'&&mysql(source))){fail('quotes','Delimitador ambíguo ou incompatível com a origem (ANSI_QUOTES não presumido).');continue;}
    if(x.delim==='"'&&source==='sqlserver')warn('quoted','Confirme QUOTED_IDENTIFIER ON na origem SQL Server.');
    const end=x.delim==='['?']':x.delim;const name=x.nome.split(end+end).join(end);replace(i,i,quote(name,target),'identifier');
   }
   if(x.tipo==='texto'){
    if(words(prev)&&prev.fim===x.ini)fail('literal-prefix','Prefixo de literal não suportado.');
    if(x.v.includes('\\'))fail('string','Escape com barra invertida depende do dialeto e da sessão.');
    if(/^N'/i.test(x.v)){if(source!=='sqlserver')fail('national','Literal nacional fora do perfil suportado.');else if(target!=='sqlserver'){replace(i,i,x.v.slice(1),'unicode');warn('unicode','Confira codificação, tipos nacionais e collation de destino.');}}
    if(target==='oracle'||source==='oracle')warn('empty','Oracle trata texto vazio como NULL; confirme valores, filtros e concatenação.');
   }
   if(x.tipo==='odbc'||(words(x)&&u==='DATE'&&next?.tipo==='texto')){
    const o=x.tipo==='odbc',literal=o?x.literal:next.v, value=literal.slice(1,-1);
    if((o&&x.marcador.toLowerCase()!=='d')||(!o&&!['postgres','oracle','mysql','mariadb'].includes(source))||!dateOK(value)){fail('date','Somente literais DATE/ODBC de calendário ISO válidos são suportados.');continue;}
    const text=target==='sqlite'?literal:['postgres','oracle'].includes(target)?'DATE '+literal:`CAST(${literal} AS DATE)`;replace(i,o?i:i+1,text,'date');if(!o)i++;
    warn('date','Confira tipos DATE/TIMESTAMP, horários, fuso e representação de datas (SQLite usa convenções de armazenamento).');continue;
   }
   if(words(x)&&next?.v==='('&&!noncall.has(u)){
    if(['ISNULL','IFNULL','NVL'].includes(u)){
     if((u==='ISNULL'&&source!=='sqlserver')||(u==='IFNULL'&&!mysql(source)&&source!=='sqlite')||(u==='NVL'&&source!=='oracle')){fail('null-function','Função de NULL incompatível com o dialeto informado.');continue;}
     let j=i+2,commas=0;for(;j<t.length&&!(t[j].v===')'&&depth[j]===depth[i]+1);j++)if(t[j].v===','&&depth[j]===depth[i]+1)commas++;
     if(commas!==1){fail('null-arity','Função de NULL requer dois argumentos.');continue;}
     replace(i,i,'COALESCE','null-fallback');warn('null-types','COALESCE pode mudar tipo, tamanho, conversão implícita ou avaliação de argumentos; confirme equivalência.');
    }else if(!common.has(u))fail('function-'+u,`Função ou construção ${u} não mapeada; revisão manual.`);
   }
  }
  // Keep edits non-overlapping (zero-length insertions at boundaries are permitted).
  const spans=edits.filter(e=>e.end>e.start).sort((a,b)=>a.start-b.start);if(spans.some((e,i)=>i&&e.start<spans[i-1].end))fail('overlap','Transformações sobrepostas; revisão manual.');
  warn('verify','Candidato estático, não validado: confirme esquema, nomes, tipos, case folding, collation, NULL, precisão e resultados nos bancos reais.');
  if(source==='oracle'||target==='oracle')warn('oracle','Confira aliases, nomes, tratamento de texto vazio e compatibilidade da versão Oracle.');
  return finish();
 }
 G.SQLDialetos={names,convert};
})(typeof window!=='undefined'?window:globalThis);
