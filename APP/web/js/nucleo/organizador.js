/* V38: reorganização conservadora de SQL, sem reescrita nem execução. */
'use strict';
(function(G){
 const up=s=>s.toUpperCase(), white=c=>!!c&&/\s/.test(c), word=c=>!!c&&/[\p{L}\p{N}_$@#]/u.test(c);
 function scan(source,dialect='sqlserver'){
  const out=[];let i=0; const mysql=dialect==='mysql';
  while(i<source.length){let start=i,c=source[i],n=source[i+1],kind='symbol';
   if(white(c)){while(white(source[i]))i++;kind='ws';}
   else if((c==='-'&&n==='-'&&(!mysql||!source[i+2]||white(source[i+2])))||(mysql&&c==='#')){while(i<source.length&&!/[\r\n]/.test(source[i]))i++;kind='line';}
   else if(c==='/'&&n==='*'){i+=2;let depth=1;while(i<source.length&&depth){if(!mysql&&source.slice(i,i+2)==='/*'){depth++;i+=2;}else if(source.slice(i,i+2)==='*/'){depth--;i+=2;}else i++;}if(depth)throw Error('Comentário de bloco não fechado. Original preservado.');kind='block';}
   else if(c==="'"||c==='"'||c==='`'||(!mysql&&c==='[')){const close=c==='['?']':c;i++;let closed=false;while(i<source.length){if(mysql&&source[i]==='\\'&&i+1<source.length){i+=2;continue;}if(source[i]===close){if(source[i+1]===close){i+=2;continue;}i++;closed=true;break;}i++;}if(!closed)throw Error('Aspas ou identificador não fechado. Original preservado.');kind='quoted';}
   else if(c==='$'&&/^\$(?:[A-Za-z_][\w]*)?\$/.test(source.slice(i))){const mark=source.slice(i).match(/^\$(?:[A-Za-z_][\w]*)?\$/)[0];const end=source.indexOf(mark,i+mark.length);if(end<0)throw Error('Literal delimitado por dólar não fechado.');i=end+mark.length;kind='quoted';}
   else if(c==='{'&&/^\{\s*(?:d|t|ts)\s+'(?:[^']|'')*'\s*\}/i.test(source.slice(i))){i+=source.slice(i).match(/^\{\s*(?:d|t|ts)\s+'(?:[^']|'')*'\s*\}/i)[0].length;kind='quoted';}
   else if(word(c)){while(word(source[i]))i++;kind='word';}
   else {i++;}
   out.push({kind,raw:source.slice(start,i),start,end:i});
  }return out;
 }
 const sig=(s,d)=>scan(s,d).filter(t=>t.kind!=='ws');
 const fingerprint=(s,d)=>JSON.stringify(sig(s,d).map(t=>[t.kind,t.raw]));
 function format(source,dialect='sqlserver'){
  if(!String(source).trim())throw Error('Cole o SELECT para organizar.');
  if(source.length>1000000)throw Error('SQL acima de 1 MB. Divida o texto para organizar.');
  const all=scan(source,dialect),tokens=all.filter(t=>t.kind!=='ws');
  const first=tokens.find(t=>!['line','block'].includes(t.kind)&&t.raw!==';');
  if(!first||!['SELECT','WITH'].includes(up(first.raw)))throw Error('Informe um SELECT ou uma consulta WITH. Nenhuma alteração foi feita.');
  // SQLCMD, delimitadores e lotes têm semântica de linha; não reorganizar.
  if(tokens.some(t=>t.kind==='word'&&['GO','DELIMITER'].includes(up(t.raw))&&/^\s*$/.test(source.slice(source.lastIndexOf('\n',t.start-1)+1,t.start)))||/^\s*(?::\w|\\\w)/m.test(source))throw Error('Diretivas ou lotes especiais detectados. Original preservado.');
  const frames=[{query:true,base:0,clause:'',between:false}],frame=()=>frames[frames.length-1];
  let output='',prev=null,caseDepth=0,lineIndent=0;
  const clauses=new Set(['FROM','WHERE','HAVING','LIMIT','OFFSET','FETCH','UNION','INTERSECT','EXCEPT','OPTION']);
  const joinMods=new Set(['LEFT','RIGHT','FULL','INNER','CROSS','OUTER','NATURAL']);
  for(let k=0;k<tokens.length;k++){
   const t=tokens[k],p=prev,next=tokens[k+1],u=t.kind==='word'?up(t.raw):'',pu=p&&p.kind==='word'?up(p.raw):'',nu=next&&next.kind==='word'?up(next.raw):'';
   let f=frame(),gap=source.slice(p?p.end:0,t.start),br=false,indent=f.base;
   if(t.raw===')'&&frames.length>1){const ended=frames.pop();f=frame();if(ended.query){br=true;indent=ended.closeIndent;}}
   if(f.query&&t.kind==='word'){
    if(u==='SELECT'){br=!!p&&p.raw!==';'&&!['UNION','ALL','INTERSECT','EXCEPT'].includes(pu);f.clause='select';f.between=false;indent=f.base;}
    else if(clauses.has(u)||(u==='GROUP'||u==='ORDER')&&nu==='BY'||joinMods.has(u)&&(nu==='JOIN'||nu==='APPLY'||nu==='OUTER')&&!joinMods.has(pu)||u==='JOIN'&&!joinMods.has(pu)||u==='APPLY'&&!joinMods.has(pu)){br=true;indent=f.base;f.clause=u==='FROM'?'from':u.toLowerCase();f.between=false;}
    else if(u==='ON'){br=true;indent=f.base+1;f.clause='on';}
    else if(u==='BETWEEN')f.between=true;
    else if(u==='AND'&&f.between)f.between=false;
    else if((u==='AND'||u==='OR')&&['where','on','having'].includes(f.clause)&&caseDepth===0){br=true;indent=f.base+1;}
    if(u==='CASE')caseDepth++;if(u==='END'&&caseDepth>0)caseDepth--;
   }
   if(p&&p.raw===','&&f.query&&f.clause==='select'&&caseDepth===0){br=true;indent=f.base+1;}
   if(pu==='SELECT'&&f.query&&!['DISTINCT','ALL','TOP'].includes(u)&&t.raw!=='*'){br=true;indent=f.base+1;}
   if(p&&p.raw==='('&&f.query&&u==='SELECT'){br=true;indent=f.base;}
   if(p&&p.kind==='line'){br=true;indent=f.base+(f.clause==='select'?1:0);}
   // Preserve every existing line break, all original non-whitespace and token adjacency.
   // New breaks only replace existing gaps or follow a syntactic separator.
   const safe=gap.length>0||p&&[',','('].includes(p.raw)||t.raw===')';
   if(p){if(br&&safe||/[\r\n]/.test(gap)){lineIndent=Math.max(0,Math.min(indent,64));output+='\n'+'    '.repeat(lineIndent);}else output+=gap?' ':'';}
   output+=t.raw;
   if(t.raw==='('){const isQuery=['SELECT','WITH'].includes(nu);frames.push({query:isQuery,base:isQuery?lineIndent+1:f.base,closeIndent:lineIndent,clause:'',between:false});}
   prev=t;
  }
  if(fingerprint(source,dialect)!==fingerprint(output,dialect))throw Error('A verificação de preservação detectou diferença. Original preservado.');
  return output;
 }
 function organize(input,dialect='sqlserver'){
  const d=G.NexDireta.decode(input),sql=format(d.sql,dialect);let code=sql;
  if(d.variable){const protectedTokens=sig(sql,dialect);if(protectedTokens.some(t=>t.kind==='line'||/[\r\n]/.test(t.raw)))throw Error('Concatenação contém comentários de linha ou literais multilinha. Não é seguro reempacotar; original preservado.');code=G.NexDireta.encode(sql,d.variable);if(fingerprint(G.NexDireta.decode(code).sql,dialect)!==fingerprint(d.sql,dialect))throw Error('Concatenação não preservou os tokens originais.');}
  return {code,sql,variable:d.variable,changed:code!==input};
 }
 G.NexOrganizador={scan,format,organize,fingerprint};
})(typeof window==='undefined'?globalThis:window);
