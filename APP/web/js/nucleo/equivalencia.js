'use strict';
(function(G){
 const types=new Set(['text','integer','decimal','float','boolean','date','timestamp','unknown']);
 const MAX_ROWS=200000,MAX_BYTES=10000000,MAX_COLS=200,MAX_CELLS=2000000;
 const fail=m=>{throw new Error(m);};
 function numeric(v,t){
  if(typeof v!=='string'||v.length>256||!(t==='integer'?/^[+-]?\d+$/:/^[+-]?\d+(?:\.\d+)?$/).test(v))fail('Número inválido: use texto decimal sem expoente.');
  let sign=v.startsWith('-')?'-':'',s=v.replace(/^[+-]/,''),[i,f='']=s.split('.');i=i.replace(/^0+(?=\d)/,'');f=f.replace(/0+$/,'');return (i==='0'&&!f?'':sign)+i+(f?'.'+f:'');
 }
 function dateValid(v){const m=/^(\d{4})-(\d{2})-(\d{2})$/.exec(v);if(!m)return false;const [y,mo,d]=m.slice(1).map(Number);const leap=y%4===0&&(y%100!==0||y%400===0);return y>=1&&mo>=1&&mo<=12&&d>=1&&d<=[31,leap?29:28,31,30,31,30,31,31,30,31,30,31][mo-1];}
 function timestampValid(v){const m=/^(\d{4}-\d{2}-\d{2})[T ](\d{2}):(\d{2}):(\d{2})(?:\.\d+)?(?:Z|[+-](\d{2}):(\d{2}))?$/.exec(v);return !!m&&dateValid(m[1])&&+m[2]<24&&+m[3]<60&&+m[4]<60&&(m[5]===undefined||+m[5]<24&&+m[6]<60);}
 function cell(v,t){if(v===null)return ['null'];if(['integer','decimal','float'].includes(t))return ['number',numeric(v,t)];if(t==='boolean'){if(typeof v!=='boolean')fail('Booleano deve ser true, false ou null.');return ['boolean',v];}if(typeof v!=='string')fail('Célula textual inválida: use texto ou null.');if(t==='date'&&!dateValid(v))fail('Data deve ser válida no calendário e usar YYYY-MM-DD.');if(t==='timestamp'&&!timestampValid(v))fail('Timestamp deve usar data e horário válidos no formato ISO explícito (sem 24:00 ou segundos intercalares).');return ['text',v];}
 function parse(raw,format,marker){
  if(typeof raw!=='string'||!raw.trim()||new TextEncoder().encode(raw).length>MAX_BYTES)fail('Forneça um resultado de até 10 MB.');let data;
  if(format==='json'){try{data=JSON.parse(raw);}catch(e){fail('JSON inválido.');}}
  else if(format==='tsv'){
   const lines=raw.replace(/^\uFEFF/,'').replace(/\r\n/g,'\n').split('\n');if(lines[lines.length-1]==='')lines.pop();if(lines.some(l=>l.includes('\r')||l.includes('"')))fail('TSV simples não suporta aspas ou quebras internas; use JSON.');
   const names=lines.shift().split('\t');if(names.length===1&&lines.some(l=>l===''))fail('Linha vazia de uma coluna é ambígua; use JSON.');data={columns:names.map(name=>({name,type:'unknown'})),rows:lines.map(l=>l.split('\t').map(v=>marker!==''&&v===marker?null:v))};
  }else fail('Formato não suportado.');
  if(!data||!Array.isArray(data.columns)||!Array.isArray(data.rows)||!data.columns.length||data.columns.length>MAX_COLS||data.rows.length>MAX_ROWS||data.rows.length*data.columns.length>MAX_CELLS)fail('Estrutura inválida ou limite excedido (200 colunas, 200 mil linhas, 2 milhões de células).');
  const columns=data.columns.map(c=>{if(!c||typeof c.name!=='string'||!c.name.trim()||!types.has(c.type))fail('Cada coluna precisa de nome e tipo reconhecido.');return {name:c.name,type:c.type};});if(new Set(columns.map(c=>c.name)).size!==columns.length)fail('Cabeçalhos duplicados: use aliases únicos.');
  const rows=data.rows.map(r=>{if(!Array.isArray(r)||r.length!==columns.length)fail('Linha com quantidade de campos incompatível.');return r.map((v,i)=>cell(v,columns[i].type));});return {columns,rows};
 }
 const key=v=>JSON.stringify(v);
 function bag(rows){const m=new Map();for(const r of rows){const k=key(r);m.set(k,(m.get(k)||0)+1);}return m;}
 function diff(a,b){let removed=0,added=0,groups=0;for(const [k,n] of a){let d=n-(b.get(k)||0);if(d>0)removed+=d;if(d!==0)groups++;}for(const [k,n] of b){let d=n-(a.get(k)||0);if(d>0)added+=d;if(!a.has(k))groups++;}return {removed,added,groups};}
 function compare(original,candidate,opt={}){
  const format=opt.format||'json',marker=typeof opt.nullMarker==='string'?opt.nullMarker:'';
  const a=parse(original,format,marker),b=parse(candidate,format,marker),an=a.columns.map(c=>c.name),bn=b.columns.map(c=>c.name),missing=an.filter(n=>!bn.includes(n)),extra=bn.filter(n=>!an.includes(n)),sameSchema=!missing.length&&!extra.length,orderColumns=key(an)===key(bn),typesKnown=[...a.columns,...b.columns].every(c=>c.type!=='unknown'),typeDifferences=[],columns=[];
  for(let i=0;i<an.length;i++){let j=bn.indexOf(an[i]);if(j<0)continue;let ta=a.columns[i].type,tb=b.columns[j].type;if(ta!==tb)typeDifferences.push({column:an[i],original:ta,candidate:tb});let av=a.rows.map(r=>r[i]),bv=b.rows.map(r=>r[j]);let d=diff(bag(av),bag(bv));columns.push({name:an[i],originalType:ta,candidateType:tb,nullOriginal:av.filter(v=>v[0]==='null').length,nullCandidate:bv.filter(v=>v[0]==='null').length,emptyOriginal:av.filter(v=>v[0]==='text'&&v[1]==='').length,emptyCandidate:bv.filter(v=>v[0]==='text'&&v[1]==='').length,...d});}
  let rowDiff=null,positionDifferences=null;if(sameSchema){const ix=an.map(n=>bn.indexOf(n)),br=b.rows.map(r=>ix.map(j=>r[j]));rowDiff=diff(bag(a.rows),bag(br));positionDifferences=Math.abs(a.rows.length-br.length);for(let i=0;i<Math.min(a.rows.length,br.length);i++)if(key(a.rows[i])!==key(br[i]))positionDifferences++;}
  const orderRequired=opt.requireOrder===true,contextConfirmed=opt.sameSnapshot===true&&opt.complete===true,typed=format==='json'&&typesKnown, schemaDiff=!sameSchema||!orderColumns||typeDifferences.length>0, contentDiff=rowDiff&&(rowDiff.removed||rowDiff.added), differs=!!(schemaDiff||contentDiff||(orderRequired&&positionDifferences>0));
  const status=differs?'different':contextConfirmed&&typed?'sample-match':'inconclusive';
  return {status,format,originalRows:a.rows.length,candidateRows:b.rows.length,missing,extra,orderColumns,typesKnown:typed,typeDifferences,columns,rowDiff,positionDifferences,orderRequired,contextConfirmed,notes:['Igualdade observada não comprova equivalência para outras populações, parâmetros ou regras de negócio.','Tipos e fotografia são declarações do analista; nenhum banco é consultado. Tipos são famílias, não metadados físicos de precisão, escala ou tamanho.','Comparação numérica exata de representações decimais; sem tolerância, arredondamento ou normalização de fuso/collation.','Relatório contém nomes de colunas e contagens, não valores de células.',...(format==='tsv'?['TSV compara texto; tipos não comprovados. Marcador NULL depende da convenção da exportação e não pode coincidir com texto real.']:[]),...(!orderRequired?['Ordem de linhas informativa; não exigida.']:[])]};
 }
 G.SQLEquivalencia={parse,compare};
})(typeof window!=='undefined'?window:globalThis);
